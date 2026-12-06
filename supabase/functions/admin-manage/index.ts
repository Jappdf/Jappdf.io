import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAdmin } from '../_shared/auth.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const serviceClient = createServiceClient();
    const authResult = await requireAdmin(req, serviceClient, ['OWNER']);
    if ('error' in authResult) {
      return jsonResponse({ error: authResult.error }, authResult.status);
    }
    const { admin } = authResult;

    const body = await req.json().catch(() => ({}));
    const operation = typeof body.operation === 'string' ? body.operation : '';

    if (operation === 'list') {
      const [{ data: roles, error: rolesErr }, { data: profiles }, { data: invitations }, { data: usersData }] =
        await Promise.all([
          serviceClient.from('admin_roles').select('*').order('created_at', { ascending: true }),
          serviceClient.from('profiles').select('user_id, display_name'),
          serviceClient
            .from('admin_invitations')
            .select('id, email, role, status, expires_at, invited_by, accepted_at, created_at, updated_at')
            .order('created_at', { ascending: false }),
          serviceClient.auth.admin.listUsers({ perPage: 1000 }),
        ]);

      if (rolesErr) {
        return jsonResponse({ error: rolesErr.message }, 500);
      }

      const profileMap = new Map(
        (profiles ?? []).map((p) => [String(p.user_id), String(p.display_name)])
      );
      const emailMap = new Map(
        (usersData?.users ?? []).map((u) => [u.id, u.email ?? null])
      );

      const admins = (roles ?? []).map((r) => ({
        user_id: String(r.user_id),
        email: emailMap.get(String(r.user_id)) ?? null,
        display_name: profileMap.get(String(r.user_id)) ?? 'Administrator',
        role: r.role,
        is_active: Boolean(r.is_active),
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));

      return jsonResponse({ admins, invitations: invitations ?? [] });
    }

    if (operation === 'deactivate' || operation === 'reactivate') {
      const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
      if (!targetUserId) {
        return jsonResponse({ error: 'targetUserId is required.' }, 400);
      }
      if (targetUserId === admin.userId) {
        return jsonResponse({ error: 'You cannot deactivate or modify your own OWNER account.' }, 400);
      }

      const { data: targetRole, error: targetErr } = await serviceClient
        .from('admin_roles')
        .select('user_id, role, is_active')
        .eq('user_id', targetUserId)
        .maybeSingle();

      if (targetErr || !targetRole) {
        return jsonResponse({ error: 'Administrator record not found.' }, 404);
      }

      if (targetRole.role === 'OWNER') {
        return jsonResponse({ error: 'OWNER privileges cannot be modified here.' }, 403);
      }

      const nextActive = operation === 'reactivate';
      const { error: updateErr } = await serviceClient
        .from('admin_roles')
        .update({ is_active: nextActive })
        .eq('user_id', targetUserId);

      if (updateErr) {
        return jsonResponse({ error: updateErr.message }, 500);
      }

      const { data: userInfo } = await serviceClient.auth.admin.getUserById(targetUserId);

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: nextActive ? 'admin.reactivated' : 'admin.deactivated',
        entity_type: 'admin',
        entity_id: targetUserId,
        metadata: { targetEmail: userInfo?.user?.email ?? null },
      });

      return jsonResponse({ updated: true, isActive: nextActive });
    }

    if (operation === 'send_password_reset') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const redirectTo = typeof body.redirectTo === 'string' ? body.redirectTo : undefined;
      if (!email) {
        return jsonResponse({ error: 'email is required.' }, 400);
      }

      const { error: resetErr } = await serviceClient.auth.resetPasswordForEmail(email, {
        redirectTo,
      });

      if (resetErr) {
        return jsonResponse({ error: resetErr.message }, 500);
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'admin.password_reset_sent',
        entity_type: 'admin',
        entity_id: null,
        metadata: { email },
      });

      return jsonResponse({ sent: true });
    }

    return jsonResponse({ error: 'Unsupported operation.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
