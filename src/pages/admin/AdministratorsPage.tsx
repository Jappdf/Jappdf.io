import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  MailPlus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../lib/format';
import {
  fetchAdminDirectory,
  inviteAdministrator,
  resendAdminInvitation,
  revokeAdminInvitation,
  setAdminActiveStatus,
  triggerAdminPasswordReset,
} from '../../services/adminService';
import type { AdminDirectoryEntry, AdminInvitation } from '../../types/database';

export function AdministratorsPage() {
  const { admin } = useAuth();
  const isOwner = admin?.role === 'OWNER';

  const [admins, setAdmins] = useState<AdminDirectoryEntry[]>([]);
  const [invitations, setInvitations] = useState<AdminInvitation[]>([]);
  const [loading, setLoading] = useState(isOwner);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [latestAcceptUrl, setLatestAcceptUrl] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [statusTarget, setStatusTarget] = useState<AdminDirectoryEntry | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDirectory = async () => {
    if (!isOwner) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDirectory();
      setAdmins(data.admins);
      setInvitations(data.invitations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load administrators.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, [isOwner]);

  if (!isOwner) {
    return (
      <div className="rounded-2xl border border-danger/30 bg-danger-soft p-6 text-text-primary">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 text-danger" />
          <div>
            <h1 className="font-serif-heading text-xl font-semibold text-danger">
              OWNER Permission Required
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Only the library OWNER can invite, deactivate, or manage administrator accounts.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (inviting || !inviteEmail.trim()) return;
    setInviting(true);
    setActionError(null);
    setActionMessage(null);
    setLatestAcceptUrl(null);
    try {
      const res = await inviteAdministrator(inviteEmail);
      setInviteEmail('');
      setLatestAcceptUrl(res.acceptUrl);
      setActionMessage(
        res.emailSent
          ? `Invitation email sent to ${res.invitation.email}.`
          : `Invitation created for ${res.invitation.email}. Share the acceptance link below.`
      );
      await loadDirectory();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to invite administrator.');
    } finally {
      setInviting(false);
    }
  };

  const handleResend = async (inv: AdminInvitation) => {
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await resendAdminInvitation(inv.id);
      setLatestAcceptUrl(res.acceptUrl);
      setActionMessage(`Invitation refreshed for ${inv.email}.`);
      await loadDirectory();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resend invitation.');
    }
  };

  const handleRevoke = async (inv: AdminInvitation) => {
    setActionError(null);
    setActionMessage(null);
    try {
      await revokeAdminInvitation(inv.id);
      setActionMessage(`Invitation for ${inv.email} revoked.`);
      await loadDirectory();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to revoke invitation.');
    }
  };

  const handleToggleAdminStatus = async () => {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const nextActive = !statusTarget.is_active;
      await setAdminActiveStatus(statusTarget.user_id, nextActive);
      setActionMessage(
        `${statusTarget.display_name} has been ${nextActive ? 'reactivated' : 'deactivated'}.`
      );
      setStatusTarget(null);
      await loadDirectory();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update administrator.');
      setStatusTarget(null);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handlePasswordReset = async (entry: AdminDirectoryEntry) => {
    if (!entry.email) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await triggerAdminPasswordReset(entry.email);
      setActionMessage(`Password reset email sent to ${entry.email}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to send password reset.');
    }
  };

  const handleCopyUrl = async () => {
    if (!latestAcceptUrl) return;
    await navigator.clipboard.writeText(latestAcceptUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
          Administrators
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          OWNER-only management. Invite administrators by email, manage access, and reset passwords.
        </p>
      </div>

      {/* Invite form */}
      <form
        onSubmit={handleInvite}
        className="space-y-4 rounded-xl border border-border-neutral bg-bg-surface p-5 shadow-subtle sm:p-6"
      >
        <h2 className="font-serif-heading text-xl font-semibold">Invite New Administrator</h2>
        <p className="text-sm text-text-secondary">
          Invited users receive the <span className="font-medium text-text-primary">ADMIN</span>{' '}
          role after accepting and setting their password. Invitations expire after 7 days.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            disabled={inviting}
            placeholder="colleague@university.edu"
            aria-label="Administrator email"
            className="min-h-[42px] flex-1 rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={inviting}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
          >
            {inviting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MailPlus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{inviting ? 'Sending...' : 'Send Invitation'}</span>
          </button>
        </div>

        {latestAcceptUrl && (
          <div className="rounded-lg border border-border-neutral bg-bg-page p-3 text-xs">
            <p className="mb-1.5 font-medium text-text-secondary">Invitation Acceptance Link:</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate font-mono text-text-primary">{latestAcceptUrl}</code>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border-neutral bg-bg-surface px-2.5 py-1 font-medium text-text-secondary hover:bg-bg-subtle"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {error && <ErrorState message={error} onRetry={loadDirectory} />}
      {actionError && <ErrorState title="Action failed" message={actionError} />}
      {actionMessage && (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          {actionMessage}
        </p>
      )}

      {loading ? (
        <LoadingState message="Loading administrator directory..." />
      ) : (
        <>
          {/* Current administrators */}
          <section className="space-y-3">
            <h2 className="font-serif-heading text-xl font-semibold">Current Accounts</h2>
            <div className="overflow-hidden rounded-xl border border-border-neutral bg-bg-surface shadow-subtle">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-neutral bg-bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-text-muted">
                      <th className="px-4 py-3">Administrator</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-neutral">
                    {admins.map((entry) => {
                      const isEntryOwner = entry.role === 'OWNER';
                      return (
                        <tr key={entry.user_id} className="hover:bg-bg-subtle/35">
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-text-primary">{entry.display_name}</p>
                            <p className="text-xs text-text-muted">{entry.email ?? entry.user_id}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isEntryOwner
                                  ? 'bg-accent text-accent-text'
                                  : 'bg-bg-subtle text-text-secondary'
                              }`}
                            >
                              {entry.role}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                entry.is_active
                                  ? 'bg-accent-soft text-accent'
                                  : 'bg-danger-soft text-danger'
                              }`}
                            >
                              {entry.is_active ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              {entry.email && (
                                <button
                                  type="button"
                                  onClick={() => handlePasswordReset(entry)}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-border-neutral bg-bg-page px-2.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                  <span>Reset Password</span>
                                </button>
                              )}
                              {!isEntryOwner && (
                                <button
                                  type="button"
                                  onClick={() => setStatusTarget(entry)}
                                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                                    entry.is_active
                                      ? 'border-danger/30 text-danger hover:bg-danger-soft'
                                      : 'border-accent/35 text-accent hover:bg-accent-soft'
                                  }`}
                                >
                                  {entry.is_active ? (
                                    <>
                                      <UserX className="h-3.5 w-3.5" />
                                      <span>Deactivate</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="h-3.5 w-3.5" />
                                      <span>Reactivate</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Invitations */}
          <section className="space-y-3">
            <h2 className="font-serif-heading text-xl font-semibold">Invitations</h2>
            {invitations.length === 0 ? (
              <EmptyState
                title="No invitations sent yet"
                description="Use the form above to invite additional administrators."
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-border-neutral bg-bg-surface shadow-subtle">
                <ul className="divide-y divide-border-neutral">
                  {invitations.map((inv) => {
                    const isExpired =
                      inv.status === 'pending' && new Date(inv.expires_at).getTime() < Date.now();
                    const effectiveStatus = isExpired ? 'expired' : inv.status;

                    return (
                      <li
                        key={inv.id}
                        className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium text-text-primary">{inv.email}</p>
                          <p className="text-xs text-text-muted">
                            Status: <span className="font-medium capitalize">{effectiveStatus}</span> ·
                            Expires {formatDateTime(inv.expires_at)}
                          </p>
                        </div>

                        {(effectiveStatus === 'pending' || effectiveStatus === 'expired') && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleResend(inv)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-border-neutral bg-bg-page px-3 text-xs font-medium text-text-secondary hover:bg-bg-subtle"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Resend</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevoke(inv)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-danger/30 px-3 text-xs font-medium text-danger hover:bg-danger-soft"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Revoke</span>
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmationDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.is_active ? 'Deactivate administrator?' : 'Reactivate administrator?'
        }
        description={
          statusTarget?.is_active
            ? `${statusTarget.display_name} will immediately lose access to the Admin Portal.`
            : `${statusTarget?.display_name ?? ''} will regain ADMIN access to the Admin Portal.`
        }
        confirmLabel={statusTarget?.is_active ? 'Deactivate' : 'Reactivate'}
        destructive={Boolean(statusTarget?.is_active)}
        busy={updatingStatus}
        onConfirm={handleToggleAdminStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}
