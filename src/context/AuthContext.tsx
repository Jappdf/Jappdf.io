import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AdminRole } from '../types/database';

export interface AuthenticatedAdmin {
  userId: string;
  email: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  admin: AuthenticatedAdmin | null;
  loading: boolean;
  authError: string | null;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState<AuthenticatedAdmin | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadAdminRecord = useCallback(async (currentSession: Session | null) => {
    if (!supabase || !currentSession?.user) {
      setAdmin(null);
      setAuthError(null);
      setLoading(false);
      return;
    }

    const user = currentSession.user;
    try {
      const [{ data: roleRow, error: roleError }, { data: profileRow }] = await Promise.all([
        supabase
          .from('admin_roles')
          .select('role, is_active')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('profiles')
          .select('display_name')
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      if (roleError) {
        setAdmin(null);
        setAuthError(roleError.message);
        setLoading(false);
        return;
      }

      if (!roleRow) {
        setAdmin(null);
        setAuthError('This account does not have administrator permissions.');
        setLoading(false);
        return;
      }

      if (!roleRow.is_active) {
        setAdmin(null);
        setAuthError('Your administrator account has been deactivated. Contact the owner.');
        setLoading(false);
        return;
      }

      setAdmin({
        userId: user.id,
        email: user.email ?? '',
        displayName: profileRow?.display_name || user.email?.split('@')[0] || 'Administrator',
        role: roleRow.role as AdminRole,
        isActive: roleRow.is_active,
      });
      setAuthError(null);
    } catch (err) {
      setAdmin(null);
      setAuthError(err instanceof Error ? err.message : 'Failed to verify administrator access.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthError(error.message);
        setLoading(false);
        return;
      }
      setSession(data.session);
      loadAdminRecord(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setLoading(true);
      loadAdminRecord(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAdminRecord]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.' };
    }
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: error.message };
    }
    setSession(data.session);
    await loadAdminRecord(data.session);
    return {};
  }, [loadAdminRecord]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setAdmin(null);
    setAuthError(null);
  }, []);

  const refreshAdmin = useCallback(async () => {
    await loadAdminRecord(session);
  }, [loadAdminRecord, session]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        admin,
        loading,
        authError,
        isConfigured: isSupabaseConfigured,
        signIn,
        signOut,
        refreshAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
