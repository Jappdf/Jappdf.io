import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAdmin } from '../_shared/auth.ts';

const PRIVATE_BUCKET = 'materials';
const MAX_PDF_BYTES = 52_428_800; // 50 MB

async function verifyUploadedPdf(
  serviceClient: ReturnType<typeof createServiceClient>,
  filePath: string
): Promise<{ ok: true; size: number } | { ok: false; error: string }> {
  if (!filePath || !filePath.startsWith('subjects/') || !filePath.endsWith('.pdf')) {
    return { ok: false, error: 'Invalid PDF storage path.' };
  }

  const folder = filePath.slice(0, filePath.lastIndexOf('/'));
  const filename = filePath.slice(filePath.lastIndexOf('/') + 1);

  const { data: listed, error: listError } = await serviceClient.storage
    .from(PRIVATE_BUCKET)
    .list(folder, { search: filename, limit: 10 });

  const fileEntry = listed?.find((obj) => obj.name === filename);
  if (listError || !fileEntry) {
    return { ok: false, error: 'Uploaded PDF was not found in private storage.' };
  }

  const metaSize =
    typeof fileEntry.metadata?.size === 'number' ? fileEntry.metadata.size : 0;

  // Read only the first 5 bytes via a short-lived signed URL + Range header
  const { data: signed, error: signError } = await serviceClient.storage
    .from(PRIVATE_BUCKET)
    .createSignedUrl(filePath, 60);

  if (signError || !signed?.signedUrl) {
    return { ok: false, error: 'Unable to verify uploaded PDF file.' };
  }

  const res = await fetch(signed.signedUrl, {
    headers: { Range: 'bytes=0-4' },
  });

  if (!res.ok && res.status !== 206) {
    return { ok: false, error: `Uploaded PDF verification failed (HTTP ${res.status}).` };
  }

  let totalSize = metaSize;
  const contentRange = res.headers.get('content-range');
  if (contentRange && contentRange.includes('/')) {
    const parsed = Number.parseInt(contentRange.split('/')[1] ?? '', 10);
    if (!Number.isNaN(parsed) && parsed > 0) totalSize = parsed;
  } else if (!totalSize) {
    const contentLen = Number.parseInt(res.headers.get('content-length') ?? '', 10);
    if (!Number.isNaN(contentLen) && contentLen > 0) totalSize = contentLen;
  }

  const reader = res.body?.getReader();
  const chunks: Uint8Array[] = [];
  let bytesRead = 0;

  if (reader) {
    while (bytesRead < 5) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      bytesRead += value.byteLength;
    }
    await reader.cancel().catch(() => undefined);
  }

  const firstFive = new Uint8Array(5);
  let offset = 0;
  for (const c of chunks) {
    const slice = c.subarray(0, 5 - offset);
    firstFive.set(slice, offset);
    offset += slice.byteLength;
    if (offset >= 5) break;
  }

  const header = offset >= 5 ? String.fromCharCode(...firstFive) : '';
  if (header !== '%PDF-') {
    return { ok: false, error: 'Uploaded file failed server-side PDF header verification.' };
  }

  if (totalSize <= 0 || totalSize > MAX_PDF_BYTES) {
    return { ok: false, error: 'Uploaded PDF size is outside allowed limits.' };
  }

  return { ok: true, size: totalSize };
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
    const authResult = await requireAdmin(req, serviceClient, ['OWNER', 'ADMIN']);
    if ('error' in authResult) {
      return jsonResponse({ error: authResult.error }, authResult.status);
    }
    const { admin } = authResult;

    const body = await req.json().catch(() => ({}));
    const operation = typeof body.operation === 'string' ? body.operation : '';

    if (operation === 'create_with_pdf' || operation === 'attach_and_save') {
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const subjectId = typeof body.subjectId === 'string' ? body.subjectId.trim() : '';
      const category =
        body.category === 'answers' || body.category === 'prev_answers'
          ? body.category
          : 'notes';
      const filePath = typeof body.filePath === 'string' ? body.filePath.trim() : '';
      const originalFilename =
        typeof body.originalFilename === 'string' ? body.originalFilename.trim() : 'document.pdf';
      const publishImmediately = Boolean(body.publishImmediately);
      const materialId = typeof body.materialId === 'string' ? body.materialId.trim() : '';

      if (!title || !subjectId || !filePath) {
        return jsonResponse({ error: 'Title, subjectId, and filePath are required.' }, 400);
      }

      // Ensure subject exists and filePath is not already assigned to another active material
      const [{ data: subjExists }, { data: pathInUse }] = await Promise.all([
        serviceClient.from('subjects').select('id').eq('id', subjectId).maybeSingle(),
        serviceClient
          .from('materials')
          .select('id')
          .eq('file_path', filePath)
          .is('deleted_at', null)
          .maybeSingle(),
      ]);

      if (!subjExists) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([filePath]).catch(() => undefined);
        return jsonResponse({ error: 'Selected subject does not exist.' }, 404);
      }
      if (pathInUse && pathInUse.id !== materialId) {
        return jsonResponse({ error: 'Duplicate storage path detected.' }, 409);
      }

      const verified = await verifyUploadedPdf(serviceClient, filePath);
      if (!verified.ok) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([filePath]).catch(() => undefined);
        return jsonResponse({ error: verified.error }, 400);
      }

      const nowIso = new Date().toISOString();

      if (operation === 'attach_and_save' && materialId) {
        const { data: existing } = await serviceClient
          .from('materials')
          .select('id, file_path')
          .eq('id', materialId)
          .is('deleted_at', null)
          .maybeSingle();

        if (!existing) {
          await serviceClient.storage.from(PRIVATE_BUCKET).remove([filePath]).catch(() => undefined);
          return jsonResponse({ error: 'Target draft material not found.' }, 404);
        }

        const { data: updated, error: updateError } = await serviceClient
          .from('materials')
          .update({
            title,
            subject_id: subjectId,
            category,
            file_path: filePath,
            original_filename: originalFilename,
            file_size: verified.size,
            mime_type: 'application/pdf',
            status: publishImmediately ? 'published' : 'draft',
            published_at: publishImmediately ? nowIso : null,
            updated_by: admin.userId,
          })
          .eq('id', materialId)
          .select('*, subject:subjects(id, name, slug, is_active)')
          .single();

        if (updateError || !updated) {
          await serviceClient.storage.from(PRIVATE_BUCKET).remove([filePath]).catch(() => undefined);
          return jsonResponse({ error: updateError?.message || 'Failed to update draft.' }, 500);
        }

        if (existing.file_path && existing.file_path !== filePath) {
          await serviceClient.storage
            .from(PRIVATE_BUCKET)
            .remove([existing.file_path])
            .catch(() => undefined);
        }

        await serviceClient.from('activity_logs').insert({
          actor_id: admin.userId,
          action: publishImmediately ? 'material.published' : 'material.uploaded',
          entity_type: 'material',
          entity_id: updated.id,
          metadata: { title: updated.title, originalFilename },
        });

        return jsonResponse({ material: updated });
      }

      const { data: inserted, error: insertError } = await serviceClient
        .from('materials')
        .insert({
          title,
          subject_id: subjectId,
          category,
          file_path: filePath,
          original_filename: originalFilename,
          file_size: verified.size,
          mime_type: 'application/pdf',
          status: publishImmediately ? 'published' : 'draft',
          published_at: publishImmediately ? nowIso : null,
          uploaded_by: admin.userId,
          updated_by: admin.userId,
        })
        .select('*, subject:subjects(id, name, slug, is_active)')
        .single();

      if (insertError || !inserted) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([filePath]).catch(() => undefined);
        return jsonResponse({ error: insertError?.message || 'Failed to save material.' }, 500);
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: publishImmediately ? 'material.published' : 'material.uploaded',
        entity_type: 'material',
        entity_id: inserted.id,
        metadata: { title: inserted.title, originalFilename },
      });

      return jsonResponse({ material: inserted });
    }

    if (operation === 'replace_pdf') {
      const materialId = typeof body.materialId === 'string' ? body.materialId.trim() : '';
      const newPath = typeof body.filePath === 'string' ? body.filePath.trim() : '';
      const originalFilename =
        typeof body.originalFilename === 'string' ? body.originalFilename.trim() : 'document.pdf';

      if (!materialId || !newPath) {
        return jsonResponse({ error: 'materialId and filePath are required.' }, 400);
      }

      const { data: existing, error: fetchError } = await serviceClient
        .from('materials')
        .select('id, title, file_path')
        .eq('id', materialId)
        .is('deleted_at', null)
        .maybeSingle();

      if (fetchError || !existing) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([newPath]).catch(() => undefined);
        return jsonResponse({ error: 'Material not found.' }, 404);
      }

      const verified = await verifyUploadedPdf(serviceClient, newPath);
      if (!verified.ok) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([newPath]).catch(() => undefined);
        return jsonResponse({ error: verified.error }, 400);
      }

      const oldPath = existing.file_path;

      const { data: updated, error: updateError } = await serviceClient
        .from('materials')
        .update({
          file_path: newPath,
          original_filename: originalFilename,
          file_size: verified.size,
          mime_type: 'application/pdf',
          updated_by: admin.userId,
        })
        .eq('id', materialId)
        .select('*, subject:subjects(id, name, slug, is_active)')
        .single();

      if (updateError || !updated) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([newPath]).catch(() => undefined);
        return jsonResponse({ error: updateError?.message || 'Failed to update material.' }, 500);
      }

      // Remove old file ONLY AFTER DB update succeeds
      if (oldPath && oldPath !== newPath) {
        await serviceClient.storage.from(PRIVATE_BUCKET).remove([oldPath]).catch(() => undefined);
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'material.replaced',
        entity_type: 'material',
        entity_id: materialId,
        metadata: { title: existing.title, originalFilename },
      });

      return jsonResponse({ material: updated });
    }

    if (operation === 'publish') {
      const materialId = typeof body.materialId === 'string' ? body.materialId.trim() : '';
      if (!materialId) {
        return jsonResponse({ error: 'materialId is required.' }, 400);
      }

      const { data: existing, error: fetchError } = await serviceClient
        .from('materials')
        .select('id, title, file_path, published_at')
        .eq('id', materialId)
        .is('deleted_at', null)
        .maybeSingle();

      if (fetchError || !existing) {
        return jsonResponse({ error: 'Material not found.' }, 404);
      }

      if (!existing.file_path) {
        return jsonResponse(
          { error: 'Cannot publish a metadata-only draft. Upload and verify a PDF first.' },
          400
        );
      }

      const verified = await verifyUploadedPdf(serviceClient, existing.file_path);
      if (!verified.ok) {
        return jsonResponse({ error: verified.error }, 400);
      }

      const { data: updated, error: updateError } = await serviceClient
        .from('materials')
        .update({
          status: 'published',
          published_at: existing.published_at ?? new Date().toISOString(),
          file_size: verified.size,
          mime_type: 'application/pdf',
          updated_by: admin.userId,
        })
        .eq('id', materialId)
        .select('*, subject:subjects(id, name, slug, is_active)')
        .single();

      if (updateError || !updated) {
        return jsonResponse({ error: updateError?.message || 'Failed to publish material.' }, 500);
      }

      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'material.published',
        entity_type: 'material',
        entity_id: materialId,
        metadata: { title: existing.title },
      });

      return jsonResponse({ material: updated });
    }

    if (operation === 'delete') {
      const materialId = typeof body.materialId === 'string' ? body.materialId.trim() : '';
      if (!materialId) {
        return jsonResponse({ error: 'materialId is required.' }, 400);
      }

      const { data: existing, error: fetchError } = await serviceClient
        .from('materials')
        .select('id, title, file_path')
        .eq('id', materialId)
        .is('deleted_at', null)
        .maybeSingle();

      if (fetchError || !existing) {
        return jsonResponse({ error: 'Material not found.' }, 404);
      }

      // 1. Make material unavailable publicly immediately
      const { error: deleteDbError } = await serviceClient
        .from('materials')
        .update({
          status: 'draft',
          deleted_at: new Date().toISOString(),
          updated_by: admin.userId,
        })
        .eq('id', materialId);

      if (deleteDbError) {
        return jsonResponse({ error: deleteDbError.message }, 500);
      }

      // 2. Clean up private storage object safely
      let storageCleanupFailed = false;
      if (existing.file_path) {
        const { error: removeError } = await serviceClient.storage
          .from(PRIVATE_BUCKET)
          .remove([existing.file_path]);
        if (removeError) {
          storageCleanupFailed = true;
        }
      }

      // 3. Record deletion in append-only activity log
      await serviceClient.from('activity_logs').insert({
        actor_id: admin.userId,
        action: 'material.deleted',
        entity_type: 'material',
        entity_id: materialId,
        metadata: {
          title: existing.title,
          storageCleanupFailed,
        },
      });

      return jsonResponse({ deleted: true, storageCleanupFailed });
    }

    return jsonResponse({ error: 'Unsupported operation.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
