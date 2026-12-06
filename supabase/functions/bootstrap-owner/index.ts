import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient } from '../_shared/auth.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const configuredSecret = Deno.env.get('OWNER_BOOTSTRAP_SECRET');
    if (!configuredSecret || configuredSecret.length < 12) {
      return jsonResponse(
        {
          error:
            'OWNER_BOOTSTRAP_SECRET is not configured on the server (must be at least 12 characters).',
        },
        503
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const providedSecret =
      typeof body.bootstrapSecret === 'string' ? body.bootstrapSecret : '';

    if (providedSecret !== configuredSecret) {
      return jsonResponse({ error: 'Invalid bootstrap secret.' }, 403);
    }

    if (!email || !email.includes('@') || !displayName || password.length < 10) {
      return jsonResponse(
        { error: 'Valid email, display name, and password (10+ characters) are required.' },
        400
      );
    }

    const serviceClient = createServiceClient();

    // Ensure no OWNER exists yet
    const { data: existingOwners, error: checkErr } = await serviceClient
      .from('admin_roles')
      .select('user_id')
      .eq('role', 'OWNER')
      .limit(1);

    if (checkErr) {
      return jsonResponse({ error: checkErr.message }, 500);
    }

    if (existingOwners && existingOwners.length > 0) {
      return jsonResponse(
        { error: 'An OWNER account already exists. Bootstrap is permanently disabled.' },
        409
      );
    }

    const { data: created, error: createErr } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createErr || !created.user) {
      return jsonResponse({ error: createErr?.message || 'Failed to create OWNER user.' }, 500);
    }

    const userId = created.user.id;

    const { error: profileErr } = await serviceClient.from('profiles').insert({
      user_id: userId,
      display_name: displayName,
    });
    if (profileErr) {
      return jsonResponse({ error: profileErr.message }, 500);
    }

    const { error: roleErr } = await serviceClient.from('admin_roles').insert({
      user_id: userId,
      role: 'OWNER',
      is_active: true,
    });
    if (roleErr) {
      return jsonResponse({ error: roleErr.message }, 500);
    }

    await serviceClient.from('activity_logs').insert({
      actor_id: userId,
      action: 'admin.owner_bootstrapped',
      entity_type: 'admin',
      entity_id: userId,
      metadata: { email },
    });

    return jsonResponse({ created: true, email });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
