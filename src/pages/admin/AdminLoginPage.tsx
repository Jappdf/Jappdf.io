import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Lock } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { SupabaseConfigNotice } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';

export function AdminLoginPage() {
  const { admin, isConfigured, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (admin) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const result = await signIn(email, password);
      if (result.error) {
        setError(result.error);
      } else {
        navigate(from, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 py-12 text-text-primary">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandMark to="/" subtitle="Admin Portal" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Student Library</span>
          </Link>
        </div>

        {!isConfigured && <SupabaseConfigNotice />}

        <div className="rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-subtle sm:p-8">
          <div className="mb-6 space-y-1.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="pt-2 font-serif-heading text-2xl font-semibold text-text-primary">
              Administrator Sign In
            </h1>
            <p className="text-sm text-text-secondary">
              Restricted to invited administrators. Public registration is disabled.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium">
                Email address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!isConfigured || submitting}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm text-text-primary focus:border-accent focus:outline-none disabled:opacity-60"
                placeholder="admin@university.edu"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={!isConfigured || submitting}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm text-text-primary focus:border-accent focus:outline-none disabled:opacity-60"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!isConfigured || submitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-text transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-border-neutral pt-4 text-center text-xs text-text-muted">
            Setting up jappdf for the first time?{' '}
            <Link to="/admin/bootstrap" className="font-medium text-accent hover:underline">
              Initialize OWNER account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
