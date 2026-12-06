import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FileCheck2, FileEdit, FileText, Upload } from 'lucide-react';
import { ActivityLog } from '../../components/admin/ActivityLog';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { categoryLabel, formatBytes, formatDate } from '../../lib/format';
import { fetchAdminDashboardData, type DashboardStats } from '../../services/adminService';

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDashboardData();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border-neutral pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Live overview of subjects, published materials, drafts, and recent administrative activity.
          </p>
        </div>

        <Link
          to="/admin/upload"
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text shadow-subtle transition-colors hover:bg-accent-hover"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Quick Upload</span>
        </Link>
      </div>

      {error && <ErrorState message={error} onRetry={loadDashboard} />}

      {loading ? (
        <LoadingState message="Loading live database metrics..." />
      ) : stats ? (
        <>
          {/* Real database stats */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle">
              <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                <span>Total Subjects</span>
                <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <p className="mt-2 font-serif-heading text-3xl font-semibold text-text-primary">
                {stats.totalSubjects}
              </p>
            </div>

            <div className="rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle">
              <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                <span>Active Subjects</span>
                <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <p className="mt-2 font-serif-heading text-3xl font-semibold text-text-primary">
                {stats.activeSubjects}
              </p>
            </div>

            <div className="rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle">
              <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                <span>Total Materials</span>
                <FileText className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <p className="mt-2 font-serif-heading text-3xl font-semibold text-text-primary">
                {stats.totalMaterials}
              </p>
            </div>

            <div className="rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle">
              <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                <span>Published</span>
                <FileCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <p className="mt-2 font-serif-heading text-3xl font-semibold text-text-primary">
                {stats.publishedMaterials}
              </p>
            </div>

            <div className="rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle">
              <div className="flex items-center justify-between text-xs font-medium text-text-muted">
                <span>Drafts</span>
                <FileEdit className="h-4 w-4 text-warning" aria-hidden="true" />
              </div>
              <p className="mt-2 font-serif-heading text-3xl font-semibold text-text-primary">
                {stats.draftMaterials}
              </p>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            {/* Recent uploads */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-heading text-xl font-semibold text-text-primary">
                  Recent Materials
                </h2>
                <Link to="/admin/materials" className="text-xs font-medium text-accent hover:underline">
                  Manage all
                </Link>
              </div>

              {stats.recentUploads.length === 0 ? (
                <EmptyState
                  title="No materials uploaded yet"
                  description="Use Quick Upload to add notes or exam answers."
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border-neutral bg-bg-surface shadow-subtle">
                  <ul className="divide-y divide-border-neutral">
                    {stats.recentUploads.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text-primary">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-text-muted">
                            {item.subject?.name ?? '—'} · {categoryLabel(item.category)} ·{' '}
                            {formatBytes(item.file_size)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              item.status === 'published'
                                ? 'bg-accent-soft text-accent'
                                : 'bg-warning-soft text-warning'
                            }`}
                          >
                            {item.status === 'published' ? 'Published' : 'Draft'}
                          </span>
                          <span className="text-[11px] text-text-muted">
                            {formatDate(item.created_at)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Recent activity */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-heading text-xl font-semibold text-text-primary">
                  Recent Activity
                </h2>
                <Link to="/admin/activity" className="text-xs font-medium text-accent hover:underline">
                  Full log
                </Link>
              </div>

              <ActivityLog logs={stats.recentActivity} compact />
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
