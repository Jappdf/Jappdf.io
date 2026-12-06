import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAdmin, sha256Hex } from '../_shared/auth.ts';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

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
    const origin = typeof body.origin === 'string' ? body.origin.replace(/\/$/, '') : '';

    if (operation === 'create') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!email || !email.includes('@')) {
        return jsonResponse({ error: 'A valid email address is required.' }, 400);
      }

      // Duplicate check against existing Auth users / admins
      const { data: usersList } = await serviceClient.auth.admin.listUsers({ perPage: 1000 });
      const existingUser = usersList?.users?.find(
        (u) => (u.email ?? '').toLowerCase() === email
      );

      if (existingUser) {
        const { data: existingRole } = await serviceClient
          .from('admin_roles')
          .select('role, is_active')
          .eq('user_id', existingUser.id)
          .maybeSingle();

        if (existingRole) {
          return jsonResponse(
            {
              error: existingRole.is_active
                ? 'This user is already an active administrator.'
                : 'This user already has a deactivated administrator account. Reactivate them instead.',
            },
            409
          );
        }
      }

      // Duplicate check against pending invitations
      const { data: existingInvite } = await serviceClient
        .from('admin_invitations')
        .select('id, expires_at')
        .ilike('email', email)
        .eq('status', 'pending')
        .maybeSingle();

      if (existingInvite && new Date(existingInvite.expires_at).getTime() > Date.now()) {
        return jsonResponse(
          { error: 'An active pending invitation already exists for this email. Resend or revoke it instead.' },
          409
        );
      }

      const rawToken = generateToken();
      const tokenHash = await sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

      const { data: invitation, error: insertError } = await serviceClient
        .from('admin_invitations')
        .insert({
          email,
          role: 'ADMIN',
          token_hash: tokenHash,
          status: 'pending',
          expires_at: expiresAt,
          invited_by: admin.userId,
        })
        .select('id, email, role, status, expires_at, invited_by, accepted_at, created_at, updated_at')
        .single();

      if (insertError || !invitation) {
        return jsonResponse(
          { error: insertError?.message || 'Failed to create invitation.' },
          500
        );
      }

      const acceptUrl = `${origin}/admin/accept-invite?token=${rawToken}`;

      // Attempt sending invite email via Supabase Auth if SMTP is configured; gracefully fall back to manual link
      let emailSent = false;
      try {
        const { error: mailError } = await serviceClient.auth.admin.inviteUserByEmail(email, {
          redirectTo: acceptUrl,
        });
        if (!mailError) emailSent = true;
      } catch {
        emailSent = false;
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'admin.invited',
        entity_type: 'admin',
        entity_id: invitation.id,
        metadata: { email },
      });

      return jsonResponse({ invitation, acceptUrl, emailSent });
    }

    if (operation === 'resend') {
      const invitationId = typeof body.invitationId === 'string' ? body.invitationId.trim() : '';
      if (!invitationId) {
        return jsonResponse({ error: 'invitationId is required.' }, 400);
      }

      const { data: existing, error: fetchError } = await serviceClient
        .from('admin_invitations')
        .select('*')
        .eq('id', invitationId)
        .maybeSingle();

      if (fetchError || !existing) {
        return jsonResponse({ error: 'Invitation not found.' }, 404);
      }

      if (existing.status === 'accepted' || existing.status === 'revoked') {
        return jsonResponse({ error: 'Cannot resend an accepted or revoked invitation.' }, 400);
      }

      const rawToken = generateToken();
      const tokenHash = await sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

      const { data: updated, error: updateError } = await serviceClient
        .from('admin_invitations')
        .update({
          token_hash: tokenHash,
          status: 'pending',
          expires_at: expiresAt,
        })
        .eq('id', invitationId)
        .select('id, email, role, status, expires_at, invited_by, accepted_at, created_at, updated_at')
        .single();

      if (updateError || !updated) {
        return jsonResponse({ error: updateError?.message || 'Failed to resend invitation.' }, 500);
      }

      const acceptUrl = `${origin}/admin/accept-invite?token=${rawToken}`;
      let emailSent = false;
      try {
        const { error: mailError } = await serviceClient.auth.admin.inviteUserByEmail(
          updated.email,
          { redirectTo: acceptUrl }
        );
        if (!mailError) emailSent = true;
      } catch {
        emailSent = false;
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'admin.invite_resent',
        entity_type: 'admin',
        entity_id: invitationId,
        metadata: { email: updated.email },
      });

      return jsonResponse({ invitation: updated, acceptUrl, emailSent });
    }

    if (operation === 'revoke') {
      const invitationId = typeof body.invitationId === 'string' ? body.invitationId.trim() : '';
      if (!invitationId) {
        return jsonResponse({ error: 'invitationId is required.' }, 400);
      }

      const { data: updated, error: updateError } = await serviceClient
        .from('admin_invitations')
        .update({ status: 'revoked' })
        .eq('id', invitationId)
        .eq('status', 'pending')
        .select('id, email')
        .maybeSingle();

      if (updateError || !updated) {
        return jsonResponse({ error: 'Pending invitation not found.' }, 404);
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'admin.invite_revoked',
        entity_type: 'admin',
        entity_id: invitationId,
        metadata: { email: updated.email },
      });

      return jsonResponse({ revoked: true });
    }

    return jsonResponse({ error: 'Unsupported operation.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
