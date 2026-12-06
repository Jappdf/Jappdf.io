import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, tryGetActiveAdmin } from '../_shared/auth.ts';

const PRIVATE_BUCKET = 'materials';
const SIGNED_URL_EXPIRY_SECONDS = 120; // Short-lived 2-minute signed URL

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const body = await req.json().catch(() => ({}));
    const materialId = typeof body.materialId === 'string' ? body.materialId.trim() : '';
    const download = Boolean(body.download);
    const adminPreview = Boolean(body.adminPreview);

    if (!materialId) {
      return jsonResponse({ error: 'materialId is required.' }, 400);
    }

    const serviceClient = createServiceClient();

    // 1. Fetch material & parent subject
    const { data: material, error: matError } = await serviceClient
      .from('materials')
      .select(
        'id, title, subject_id, file_path, original_filename, file_size, mime_type, status, deleted_at, subject:subjects(id, is_active)'
      )
      .eq('id', materialId)
      .maybeSingle();

    if (matError) {
      return jsonResponse({ error: matError.message }, 500);
    }

    // 2. Verify material exists and is not deleted
    if (!material || material.deleted_at !== null) {
      return jsonResponse({ error: 'Material not found or has been removed.' }, 404);
    }

    const subjectObj = Array.isArray(material.subject)
      ? material.subject[0]
      : material.subject;

    // If adminPreview requested, verify caller is genuinely an active admin in DB
    let isVerifiedAdmin = false;
    if (adminPreview) {
      const verified = await tryGetActiveAdmin(req, serviceClient);
      if (!verified) {
        return jsonResponse({ error: 'Administrator authorization required for preview.' }, 403);
      }
      isVerifiedAdmin = true;
    }

    // 3 & 4. For public access, verify material is published and parent subject is active
    if (!isVerifiedAdmin) {
      if (material.status !== 'published') {
        return jsonResponse({ error: 'This document is not published.' }, 403);
      }
      if (!subjectObj || subjectObj.is_active !== true) {
        return jsonResponse({ error: 'This subject is currently unavailable.' }, 403);
      }
    }

    // 5. Verify file_path belongs to the material and is present
    const filePath = typeof material.file_path === 'string' ? material.file_path.trim() : '';
    if (!filePath || !filePath.endsWith('.pdf')) {
      return jsonResponse({ error: 'No valid PDF file is attached to this material.' }, 404);
    }

    // 6. Verify file exists in private storage before issuing signed URL
    const folder = filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/')) : '';
    const filename = filePath.includes('/') ? filePath.slice(filePath.lastIndexOf('/') + 1) : filePath;

    const { data: listed, error: listError } = await serviceClient.storage
      .from(PRIVATE_BUCKET)
      .list(folder, { search: filename, limit: 10 });

    if (listError || !listed || !listed.some((obj) => obj.name === filename)) {
      return jsonResponse({ error: 'PDF file could not be located in private storage.' }, 404);
    }

    const downloadFilename =
      material.original_filename || `${material.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;

    const { data: signed, error: signError } = await serviceClient.storage
      .from(PRIVATE_BUCKET)
      .createSignedUrl(filePath, SIGNED_URL_EXPIRY_SECONDS, {
        download: download ? downloadFilename : false,
      });

    if (signError || !signed?.signedUrl) {
      return jsonResponse(
        { error: signError?.message || 'Unable to generate signed PDF URL.' },
        500
      );
    }

    return jsonResponse({
      signedUrl: signed.signedUrl,
      expiresIn: SIGNED_URL_EXPIRY_SECONDS,
      filename: downloadFilename,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
