import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    );
  }
  return supabase;
}

async function extractFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (!error || typeof error !== 'object') return fallback;

  const errObj = error as { message?: string; context?: Response };
  const ctx = errObj.context;

  if (ctx && typeof ctx.clone === 'function') {
    try {
      const cloned = ctx.clone();
      const json = await cloned.json();
      if (json && typeof json.error === 'string' && json.error.trim()) {
        return `${json.error} (HTTP ${ctx.status})`;
      }
      if (json && typeof json.message === 'string' && json.message.trim()) {
        return `${json.message} (HTTP ${ctx.status})`;
      }
    } catch {
      try {
        const text = await ctx.clone().text();
        if (text.trim()) {
          return `${text.trim()} (HTTP ${ctx.status})`;
        }
      } catch {
        // Ignore parse failures
      }
    }
  }

  return errObj.message || fallback;
}

export async function invokeEdgeFunction<T>(
  functionName: string,
  body: Record<string, unknown>,
  options: { requireAuth?: boolean; fallbackError?: string } = {}
): Promise<T> {
  const client = getSupabaseClient();
  const headers: Record<string, string> = {};

  const {
    data: { session },
  } = await client.auth.getSession();

  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  } else if (options.requireAuth) {
    throw new Error('Your administrator session has expired. Please sign in again.');
  }

  const { data, error } = await client.functions.invoke(functionName, {
    body,
    headers,
  });

  if (error) {
    const detailed = await extractFunctionErrorMessage(
      error,
      options.fallbackError ?? `Failed calling ${functionName}.`
    );
    throw new Error(detailed);
  }

  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    throw new Error(data.error);
  }

  return data as T;
}
