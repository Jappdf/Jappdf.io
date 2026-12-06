import { useEffect, useMemo, useState } from 'react';
import { ActivityLog } from '../../components/admin/ActivityLog';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { fetchActivityLogs } from '../../services/adminService';
import type { ActivityLog as ActivityLogEntry } from '../../types/database';

export function ActivityLogPage() {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [entityFilter, setEntityFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchActivityLogs(150);
      setLogs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load activity log.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    if (entityFilter === 'all') return logs;
    return logs.filter((item) => item.entity_type === entityFilter);
  }, [logs, entityFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border-neutral pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
            Activity Log
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Append-only administrative audit trail. Historical records cannot be edited or deleted.
          </p>
        </div>

        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          aria-label="Filter activity by entity type"
          className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-surface px-3 text-sm focus:border-accent focus:outline-none"
        >
          <option value="all">All events</option>
          <option value="material">Materials</option>
          <option value="subject">Subjects</option>
          <option value="admin">Administrators</option>
        </select>
      </div>

      {error && <ErrorState message={error} onRetry={loadLogs} />}

      {loading ? (
        <LoadingState message="Loading audit log..." />
      ) : (
        <ActivityLog logs={filteredLogs} />
      )}
    </div>
  );
}
