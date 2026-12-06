import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, UserCheck } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { SupabaseConfigNotice } from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import { acceptAdminInvitation } from '../../services/adminService';

export function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';

  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedEmail, setAcceptedEmail] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!token) {
      setError('Invitation token is missing from the link.');
      return;
    }
    if (password.length < 10) {
      setError('Password must be at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await acceptAdminInvitation({ token, displayName, password });
      setAcceptedEmail(result.email);
      setTimeout(() => navigate('/admin/login'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 py-12 text-text-primary">
      <div className="w-full max-w-md space-y-6">
        <BrandMark to="/" subtitle="Administrator Invitation" />
        {!isSupabaseConfigured && <SupabaseConfigNotice />}

        <div className="rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-subtle sm:p-8">
          <div className="mb-6 space-y-1.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="pt-2 font-serif-heading text-2xl font-semibold">
              Accept Administrator Invitation
            </h1>
            <p className="text-sm text-text-secondary">
              Set your display name and password to activate your jappdf ADMIN account.
            </p>
          </div>

          {acceptedEmail ? (
            <div className="space-y-3 rounded-xl bg-accent-soft p-4 text-sm text-accent">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-medium">Account activated for {acceptedEmail}</p>
                  <p className="mt-1 text-xs">Redirecting you to the administrator sign-in page...</p>
                </div>
              </div>
              <Link to="/admin/login" className="inline-block text-xs font-semibold underline">
                Go to sign in now
              </Link>
            </div>
          ) : !token ? (
            <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
              Invalid invitation link. Ask the library OWNER to send or copy a fresh invitation link.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="invite-name" className="mb-1.5 block text-sm font-medium">
                  Full name
                </label>
                <input
                  id="invite-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={!isSupabaseConfigured || submitting}
                  className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                  placeholder="Dr. A. Sharma"
                />
              </div>

              <div>
                <label htmlFor="invite-password" className="mb-1.5 block text-sm font-medium">
                  Password (minimum 10 characters)
                </label>
                <input
                  id="invite-password"
                  type="password"
                  required
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!isSupabaseConfigured || submitting}
                  className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="invite-confirm" className="mb-1.5 block text-sm font-medium">
                  Confirm password
                </label>
                <input
                  id="invite-confirm"
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={!isSupabaseConfigured || submitting}
                  className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={!isSupabaseConfigured || submitting}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? 'Activating...' : 'Activate ADMIN Account'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
