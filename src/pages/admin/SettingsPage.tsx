import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateOwnDisplayName } from '../../services/adminService';

export function SettingsPage() {
  const { admin, refreshAdmin } = useAuth();
  const isOwner = admin?.role === 'OWNER';

  const [displayName, setDisplayName] = useState(admin?.displayName ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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
              Protected settings are restricted to the library OWNER.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!admin || saving || !displayName.trim()) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateOwnDisplayName(admin.userId, displayName);
      await refreshAdmin();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">Settings</h1>
        <p className="mt-1 text-sm text-text-secondary">
          OWNER-only configuration, security posture, and account profile.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-border-neutral bg-bg-surface p-6 shadow-subtle"
      >
        <h2 className="font-serif-heading text-xl font-semibold">Owner Profile</h2>

        <div>
          <label htmlFor="owner-display-name" className="mb-1.5 block text-sm font-medium">
            Display name
          </label>
          <input
            id="owner-display-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="min-h-[42px] w-full max-w-md rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
          />
        </div>

        <p className="text-xs text-text-muted">Signed in as {admin.email}</p>

        {error && (
          <p role="alert" className="text-xs font-medium text-danger">
            {error}
          </p>
        )}

        {saved && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-accent">
            <CheckCircle2 className="h-4 w-4" />
            Profile updated.
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Save profile</span>
        </button>
      </form>

      <section className="space-y-3 rounded-xl border border-border-neutral bg-bg-surface p-6 shadow-subtle">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="font-serif-heading text-xl font-semibold">Security Architecture</h2>
        </div>

        <ul className="space-y-2 text-sm text-text-secondary">
          <li>
            • <strong className="text-text-primary">Public registration disabled:</strong> Only
            invited administrators can join via signed invitation tokens.
          </li>
          <li>
            • <strong className="text-text-primary">Private storage bucket:</strong> PDFs are
            stored in the private <code className="font-mono text-xs">materials</code> bucket and
            served exclusively via short-lived signed URLs from the{' '}
            <code className="font-mono text-xs">get-pdf-url</code> Edge Function.
          </li>
          <li>
            • <strong className="text-text-primary">Draft &amp; inactive subject isolation:</strong>{' '}
            Row-level security and backend verification prevent public access to drafts, deleted
            documents, and materials inside deactivated subjects.
          </li>
          <li>
            • <strong className="text-text-primary">Append-only audit logs:</strong>{' '}
            Database triggers and RLS prevent editing or deleting historical activity logs.
          </li>
        </ul>
      </section>
    </div>
  );
}
