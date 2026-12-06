import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export type AdminRole = 'OWNER' | 'ADMIN';

export interface VerifiedAdmin {
  userId: string;
  email: string;
  role: AdminRole;
}

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.');
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requireAdmin(
  req: Request,
  serviceClient: SupabaseClient,
  allowedRoles: AdminRole[] = ['OWNER', 'ADMIN']
): Promise<{ admin: VerifiedAdmin } | { error: string; status: number }> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { error: 'Missing Authorization bearer token.', status: 401 };
  }

  const {
    data: { user },
    error: authError,
  } = await serviceClient.auth.getUser(token);

  if (authError || !user) {
    return { error: 'Invalid or expired authentication token.', status: 401 };
  }

  const { data: roleRow, error: roleError } = await serviceClient
    .from('admin_roles')
    .select('role, is_active')
    .eq('user_id', user.id)
    .maybeSingle();

  if (roleError) {
    return { error: `Administrator role query failed: ${roleError.message}`, status: 500 };
  }

  if (!roleRow) {
    return { error: 'Administrator role not found.', status: 403 };
  }

  if (!roleRow.is_active) {
    return { error: 'Administrator account is deactivated.', status: 403 };
  }

  const role = roleRow.role as AdminRole;
  if (!allowedRoles.includes(role)) {
    return { error: 'Insufficient permissions for this action.', status: 403 };
  }

  return {
    admin: {
      userId: user.id,
      email: user.email ?? '',
      role,
    },
  };
}

export async function tryGetActiveAdmin(
  req: Request,
  serviceClient: SupabaseClient
): Promise<VerifiedAdmin | null> {
  const res = await requireAdmin(req, serviceClient, ['OWNER', 'ADMIN']);
  if ('admin' in res) return res.admin;
  return null;
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
