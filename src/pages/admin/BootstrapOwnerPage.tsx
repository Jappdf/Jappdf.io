import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { SupabaseConfigNotice } from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import { bootstrapOwnerAccount } from '../../services/adminService';

export function BootstrapOwnerPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (password.length < 10) {
      setError('Choose a strong password of at least 10 characters.');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      await bootstrapOwnerAccount({
        email,
        displayName,
        password,
        bootstrapSecret,
      });
      setSuccess(true);
      setTimeout(() => navigate('/admin/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize owner account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 py-12 text-text-primary">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandMark to="/" subtitle="Initial Setup" />
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>

        {!isSupabaseConfigured && <SupabaseConfigNotice />}

        <div className="rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-subtle sm:p-8">
          <div className="mb-6 space-y-1.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="pt-2 font-serif-heading text-2xl font-semibold">
              Initialize OWNER Account
            </h1>
            <p className="text-sm leading-relaxed text-text-secondary">
              One-time setup protected by your server-side{' '}
              <code className="rounded bg-bg-subtle px-1 py-0.5 font-mono text-xs">
                OWNER_BOOTSTRAP_SECRET
              </code>{' '}
              Edge Function secret. Disabled permanently once an OWNER exists.
            </p>
          </div>

          {success ? (
            <div className="flex items-start gap-3 rounded-xl bg-accent-soft p-4 text-sm text-accent">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>OWNER account created. Redirecting to sign in...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="owner-name" className="mb-1.5 block text-sm font-medium">
                  Display name
                </label>
                <input
                  id="owner-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={!isSupabaseConfigured || submitting}
                  className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                  placeholder="Library Maintainer"
                />
              </div>

              <div>
                <label htmlFor="owner-email" className="mb-1.5 block text-sm font-medium">
                  Email address
                </label>
                <input
                  id="owner-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!isSupabaseConfigured || submitting}
                  className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                  placeholder="owner@university.edu"
                />
              </div>

              <div>
                <label htmlFor="owner-password" className="mb-1.5 block text-sm font-medium">
                  Password (minimum 10 characters)
                </label>
                <input
                  id="owner-password"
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
                <label htmlFor="bootstrap-secret" className="mb-1.5 block text-sm font-medium">
                  Bootstrap secret
                </label>
                <input
                  id="bootstrap-secret"
                  type="password"
                  required
                  value={bootstrapSecret}
                  onChange={(e) => setBootstrapSecret(e.target.value)}
                  disabled={!isSupabaseConfigured || submitting}
                  className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                  placeholder="Server-configured OWNER_BOOTSTRAP_SECRET"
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
                <span>{submitting ? 'Creating OWNER...' : 'Create OWNER account'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
