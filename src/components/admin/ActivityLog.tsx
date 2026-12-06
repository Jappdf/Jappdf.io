import { Activity } from 'lucide-react';
import { formatDateTime } from '../../lib/format';
import type { ActivityLog as ActivityLogEntry } from '../../types/database';
import { EmptyState } from '../StateViews';

interface ActivityLogProps {
  logs: ActivityLogEntry[];
  compact?: boolean;
}

const ACTION_LABELS: Record<string, string> = {
  'subject.created': 'Created subject',
  'subject.updated': 'Updated subject',
  'subject.activated': 'Activated subject',
  'subject.deactivated': 'Deactivated subject',
  'subject.deleted': 'Deleted empty subject',
  'material.draft_created': 'Created draft',
  'material.uploaded': 'Uploaded PDF',
  'material.published': 'Published material',
  'material.unpublished': 'Unpublished material',
  'material.updated': 'Edited material details',
  'material.replaced': 'Replaced PDF file',
  'material.deleted': 'Deleted material',
  'admin.invited': 'Invited administrator',
  'admin.invite_resent': 'Resent administrator invite',
  'admin.invite_revoked': 'Revoked administrator invite',
  'admin.invite_accepted': 'Accepted administrator invite',
  'admin.deactivated': 'Deactivated administrator',
  'admin.reactivated': 'Reactivated administrator',
  'admin.password_reset_sent': 'Sent password reset',
  'admin.owner_bootstrapped': 'Bootstrapped initial owner',
};

function summarizeMetadata(metadata: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof metadata.title === 'string') parts.push(metadata.title);
  if (typeof metadata.name === 'string') parts.push(metadata.name);
  if (typeof metadata.email === 'string') parts.push(metadata.email);
  if (typeof metadata.targetEmail === 'string') parts.push(metadata.targetEmail);
  if (typeof metadata.originalFilename === 'string') parts.push(metadata.originalFilename);
  return parts.join(' · ');
}

export function ActivityLog({ logs, compact = false }: ActivityLogProps) {
  if (logs.length === 0) {
    return (
      <EmptyState
        title="No activity recorded yet"
        description="Administrative uploads, edits, publications, and role changes will appear here."
        icon={<Activity className="h-5 w-5" aria-hidden="true" />}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border-neutral bg-bg-surface shadow-subtle">
      <ul className="divide-y divide-border-neutral">
        {logs.map((entry) => {
          const actionText = ACTION_LABELS[entry.action] ?? entry.action;
          const actorName = entry.actor_profile?.display_name ?? 'System';
          const detail = summarizeMetadata(entry.metadata ?? {});

          return (
            <li
              key={entry.id}
              className={`flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between ${
                compact ? 'px-4 py-3' : 'px-5 py-3.5'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm text-text-primary">
                  <span className="font-medium">{actorName}</span>{' '}
                  <span className="text-text-secondary">{actionText}</span>
                  {detail && (
                    <span className="font-medium text-text-primary"> — {detail}</span>
                  )}
                </p>
                {!compact && (
                  <p className="mt-0.5 text-xs text-text-muted">
                    {entry.entity_type}
                    {entry.entity_id ? ` · ${entry.entity_id.slice(0, 8)}` : ''}
                  </p>
                )}
              </div>

              <time
                dateTime={entry.created_at}
                className="shrink-0 text-xs text-text-muted"
              >
                {formatDateTime(entry.created_at)}
              </time>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
