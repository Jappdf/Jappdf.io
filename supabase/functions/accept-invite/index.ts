import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, sha256Hex } from '../_shared/auth.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!token || !displayName || password.length < 10) {
      return jsonResponse(
        { error: 'Valid token, display name, and password (10+ characters) are required.' },
        400
      );
    }

    const serviceClient = createServiceClient();
    const tokenHash = await sha256Hex(token);

    const { data: invite, error: inviteError } = await serviceClient
      .from('admin_invitations')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (inviteError || !invite) {
      return jsonResponse({ error: 'Invitation token is invalid.' }, 404);
    }

    if (invite.status !== 'pending') {
      return jsonResponse({ error: `This invitation has already been ${invite.status}.` }, 400);
    }

    if (new Date(invite.expires_at).getTime() < Date.now()) {
      await serviceClient
        .from('admin_invitations')
        .update({ status: 'expired' })
        .eq('id', invite.id);
      return jsonResponse({ error: 'This invitation has expired. Request a new one from the OWNER.' }, 400);
    }

    const email = String(invite.email).toLowerCase();

    // Create user or update password if inviteUserByEmail pre-created an unconfirmed user
    const { data: usersList } = await serviceClient.auth.admin.listUsers({ perPage: 1000 });
    const existingUser = usersList?.users?.find((u) => (u.email ?? '').toLowerCase() === email);

    let userId: string;
    if (existingUser) {
      const { data: updatedUser, error: updateErr } =
        await serviceClient.auth.admin.updateUserById(existingUser.id, {
          password,
          email_confirm: true,
        });
      if (updateErr || !updatedUser.user) {
        return jsonResponse({ error: updateErr?.message || 'Unable to set password.' }, 500);
      }
      userId = updatedUser.user.id;
    } else {
      const { data: createdUser, error: createErr } = await serviceClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createErr || !createdUser.user) {
        return jsonResponse({ error: createErr?.message || 'Unable to create user.' }, 500);
      }
      userId = createdUser.user.id;
    }

    // Create profile and assign ADMIN role (never OWNER)
    const { error: profileErr } = await serviceClient.from('profiles').upsert({
      user_id: userId,
      display_name: displayName,
    });
    if (profileErr) {
      return jsonResponse({ error: profileErr.message }, 500);
    }

    const { error: roleErr } = await serviceClient.from('admin_roles').upsert({
      user_id: userId,
      role: 'ADMIN',
      is_active: true,
    });
    if (roleErr) {
      return jsonResponse({ error: roleErr.message }, 500);
    }

    await serviceClient
      .from('admin_invitations')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
      })
      .eq('id', invite.id);

    await serviceClient.from('activity_logs').insert({
      actor_id: userId,
      action: 'admin.invite_accepted',
      entity_type: 'admin',
      entity_id: userId,
      metadata: { email, role: 'ADMIN' },
    });

    return jsonResponse({ email, role: 'ADMIN' });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
