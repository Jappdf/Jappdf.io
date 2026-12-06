import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
      const client = getSupabaseClient();
      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
      } else {
        setUpdated(true);
        setTimeout(() => navigate('/admin'), 1500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 py-12 text-text-primary">
      <div className="w-full max-w-md space-y-6">
        <BrandMark to="/" subtitle="Password Reset" />
        <div className="rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-subtle sm:p-8">
          <div className="mb-6 space-y-1.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <KeyRound className="h-5 w-5" />
            </div>
            <h1 className="pt-2 font-serif-heading text-2xl font-semibold">Set New Password</h1>
            <p className="text-sm text-text-secondary">
              Choose a new password for your administrator account.
            </p>
          </div>

          {updated ? (
            <div className="flex items-start gap-2.5 rounded-xl bg-accent-soft p-4 text-sm text-accent">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium">Password updated successfully.</p>
                <Link to="/admin" className="mt-1 inline-block text-xs underline">
                  Continue to Admin Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-password" className="mb-1.5 block text-sm font-medium">
                  New password
                </label>
                <input
                  id="reset-password"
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
                <label htmlFor="reset-confirm" className="mb-1.5 block text-sm font-medium">
                  Confirm new password
                </label>
                <input
                  id="reset-confirm"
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
                <span>{submitting ? 'Updating...' : 'Update password'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
