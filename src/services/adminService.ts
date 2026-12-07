import { getSupabaseClient, invokeEdgeFunction } from '../lib/supabase';
import { validatePdfFile } from '../lib/format';
import type {
  ActivityLog,
  AdminDirectoryEntry,
  AdminInvitation,
  MaterialCategory,
  MaterialWithSubject,
  Subject,
  SubjectAdminSummary,
  SubjectSemesterType,
} from '../types/database';

const PRIVATE_BUCKET = 'materials';

export interface DashboardStats {
  totalSubjects: number;
  activeSubjects: number;
  totalMaterials: number;
  publishedMaterials: number;
  draftMaterials: number;
  recentUploads: MaterialWithSubject[];
  recentActivity: ActivityLog[];
}

function normalizeMaterial(row: Record<string, unknown>): MaterialWithSubject {
  const subjectRaw = row.subject as Record<string, unknown> | Record<string, unknown>[] | null;
  const subjectObj = Array.isArray(subjectRaw) ? subjectRaw[0] ?? null : subjectRaw;

  return {
    id: String(row.id),
    title: String(row.title),
    subject_id: String(row.subject_id),
    category: row.category as MaterialCategory,
    file_path: row.file_path ? String(row.file_path) : null,
    original_filename: row.original_filename ? String(row.original_filename) : null,
    file_size: typeof row.file_size === 'number' ? row.file_size : null,
    mime_type: row.mime_type ? String(row.mime_type) : null,
    status: row.status as 'draft' | 'published',
    published_at: row.published_at ? String(row.published_at) : null,
    uploaded_by: row.uploaded_by ? String(row.uploaded_by) : null,
    updated_by: row.updated_by ? String(row.updated_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    deleted_at: row.deleted_at ? String(row.deleted_at) : null,
    subject: subjectObj
      ? {
          id: String(subjectObj.id),
          name: String(subjectObj.name),
          slug: String(subjectObj.slug),
          is_active: Boolean(subjectObj.is_active),
        }
      : null,
  };
}

export async function recordActivityLog(params: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('activity_logs').insert({
    actor_id: params.actorId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    metadata: params.metadata ?? {},
  });
  if (error) {
    console.error('Failed to record activity log:', error.message);
  }
}

export async function fetchAdminDashboardData(): Promise<DashboardStats> {
  const client = getSupabaseClient();

  const [
    { data: subjects, error: subjError },
    { data: materials, error: matError },
    { data: activity, error: actError },
  ] = await Promise.all([
    client.from('subjects').select('id, is_active'),
    client
      .from('materials')
      .select('*, subject:subjects(id, name, slug, is_active)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    client
      .from('activity_logs')
      .select('*, actor_profile:profiles(display_name)')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  if (subjError) throw new Error(subjError.message);
  if (matError) throw new Error(matError.message);
  if (actError) throw new Error(actError.message);

  const subjectRows = subjects ?? [];
  const materialRows = (materials ?? []).map((row) =>
    normalizeMaterial(row as Record<string, unknown>)
  );

  return {
    totalSubjects: subjectRows.length,
    activeSubjects: subjectRows.filter((s) => s.is_active).length,
    totalMaterials: materialRows.length,
    publishedMaterials: materialRows.filter((m) => m.status === 'published').length,
    draftMaterials: materialRows.filter((m) => m.status === 'draft').length,
    recentUploads: materialRows.slice(0, 5),
    recentActivity: (activity ?? []) as ActivityLog[],
  };
}

export async function fetchAllSubjectsAdmin(): Promise<SubjectAdminSummary[]> {
  const client = getSupabaseClient();

  const [{ data: subjects, error: subjError }, { data: materials, error: matError }] =
    await Promise.all([
      client
        .from('subjects')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      client
        .from('materials')
        .select('subject_id, status')
        .is('deleted_at', null),
    ]);

  if (subjError) throw new Error(subjError.message);
  if (matError) throw new Error(matError.message);

  const counts = new Map<string, { published: number; draft: number }>();
  for (const row of materials ?? []) {
    const sid = String(row.subject_id);
    const entry = counts.get(sid) ?? { published: 0, draft: 0 };
    if (row.status === 'published') {
      entry.published += 1;
    } else {
      entry.draft += 1;
    }
    counts.set(sid, entry);
  }

  return ((subjects ?? []) as Subject[]).map((subj) => {
    const c = counts.get(subj.id) ?? { published: 0, draft: 0 };
    return {
      ...subj,
      semester_type: subj.semester_type === 'previous' ? 'previous' : 'ongoing',
      published_count: c.published,
      draft_count: c.draft,
      total_count: c.published + c.draft,
    };
  });
}

export async function createSubject(params: {
  actorId: string;
  name: string;
  slug: string;
  description: string;
  semesterType?: SubjectSemesterType;
  sortOrder: number;
  isActive: boolean;
}): Promise<Subject> {
  const semesterType: SubjectSemesterType =
    params.semesterType === 'previous' ? 'previous' : 'ongoing';
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('subjects')
    .insert({
      name: params.name.trim(),
      slug: params.slug.trim(),
      description: params.description.trim(),
      semester_type: semesterType,
      sort_order: params.sortOrder,
      is_active: params.isActive,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: 'subject.created',
    entityType: 'subject',
    entityId: data.id,
    metadata: {
      name: data.name,
      slug: data.slug,
      semester_type: data.semester_type,
      is_active: data.is_active,
    },
  });

  return data as Subject;
}

export async function updateSubject(params: {
  actorId: string;
  id: string;
  name: string;
  slug: string;
  description: string;
  semesterType?: SubjectSemesterType;
  sortOrder: number;
  isActive: boolean;
}): Promise<Subject> {
  const semesterType: SubjectSemesterType =
    params.semesterType === 'previous' ? 'previous' : 'ongoing';
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('subjects')
    .update({
      name: params.name.trim(),
      slug: params.slug.trim(),
      description: params.description.trim(),
      semester_type: semesterType,
      sort_order: params.sortOrder,
      is_active: params.isActive,
    })
    .eq('id', params.id)
    .select('*')
    .single();

  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: 'subject.updated',
    entityType: 'subject',
    entityId: data.id,
    metadata: {
      name: data.name,
      slug: data.slug,
      semester_type: data.semester_type,
      is_active: data.is_active,
    },
  });

  return data as Subject;
}

export async function toggleSubjectActive(params: {
  actorId: string;
  subject: Subject;
}): Promise<Subject> {
  const client = getSupabaseClient();
  const nextActive = !params.subject.is_active;

  const { data, error } = await client
    .from('subjects')
    .update({ is_active: nextActive })
    .eq('id', params.subject.id)
    .select('*')
    .single();

  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: nextActive ? 'subject.activated' : 'subject.deactivated',
    entityType: 'subject',
    entityId: params.subject.id,
    metadata: { name: params.subject.name, slug: params.subject.slug },
  });

  return data as Subject;
}

export async function deleteEmptySubject(params: {
  actorId: string;
  subject: SubjectAdminSummary;
}): Promise<void> {
  if (params.subject.total_count > 0) {
    throw new Error(
      'Cannot delete a subject that contains materials. Deactivate the subject instead.'
    );
  }

  const client = getSupabaseClient();
  const { error } = await client.from('subjects').delete().eq('id', params.subject.id);
  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: 'subject.deleted',
    entityType: 'subject',
    entityId: params.subject.id,
    metadata: { name: params.subject.name, slug: params.subject.slug },
  });
}

export async function fetchAllMaterialsAdmin(): Promise<MaterialWithSubject[]> {
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('materials')
    .select('*, subject:subjects(id, name, slug, is_active)')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => normalizeMaterial(row as Record<string, unknown>));
}

export async function createMetadataDraft(params: {
  actorId: string;
  title: string;
  subjectId: string;
  category: MaterialCategory;
}): Promise<MaterialWithSubject> {
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('materials')
    .insert({
      title: params.title.trim(),
      subject_id: params.subjectId,
      category: params.category,
      status: 'draft',
      file_path: null,
      original_filename: null,
      file_size: null,
      mime_type: null,
      published_at: null,
      uploaded_by: params.actorId,
      updated_by: params.actorId,
    })
    .select('*, subject:subjects(id, name, slug, is_active)')
    .single();

  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: 'material.draft_created',
    entityType: 'material',
    entityId: data.id,
    metadata: { title: data.title, type: 'metadata_only' },
  });

  return normalizeMaterial(data as Record<string, unknown>);
}

function buildUniqueStoragePath(subjectId: string): string {
  const uuid =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `subjects/${subjectId}/${uuid}.pdf`;
}

export async function uploadMaterialWithPdf(params: {
  actorId: string;
  title: string;
  subjectId: string;
  category: MaterialCategory;
  file: File;
  publishImmediately: boolean;
  existingMaterialId?: string;
  onProgress?: (percent: number) => void;
}): Promise<MaterialWithSubject> {
  const validation = await validatePdfFile(params.file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid PDF file.');
  }

  const client = getSupabaseClient();
  const storagePath = buildUniqueStoragePath(params.subjectId);

  params.onProgress?.(15);

  const { error: uploadError } = await client.storage
    .from(PRIVATE_BUCKET)
    .upload(storagePath, params.file, {
      contentType: 'application/pdf',
      upsert: false,
      cacheControl: '3600',
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  params.onProgress?.(60);

  const originalFilename = params.file.name?.trim().toLowerCase().endsWith('.pdf')
    ? params.file.name.trim()
    : `${params.file.name?.trim() || 'document'}.pdf`;

  // Verify and persist via Edge Function (checks server-side PDF magic header & storage presence)
  try {
    const data = await invokeEdgeFunction<{ material?: Record<string, unknown> }>(
      'admin-materials',
      {
        operation: params.existingMaterialId ? 'attach_and_save' : 'create_with_pdf',
        materialId: params.existingMaterialId ?? null,
        title: params.title.trim(),
        subjectId: params.subjectId,
        category: params.category,
        filePath: storagePath,
        originalFilename,
        fileSize: params.file.size,
        mimeType: 'application/pdf',
        publishImmediately: params.publishImmediately,
      },
      {
        requireAuth: true,
        fallbackError: 'Server verification of uploaded PDF failed.',
      }
    );

    if (!data?.material) {
      await client.storage.from(PRIVATE_BUCKET).remove([storagePath]).catch(() => undefined);
      throw new Error('Server verification of uploaded PDF failed.');
    }

    params.onProgress?.(100);
    return normalizeMaterial(data.material);
  } catch (err) {
    await client.storage.from(PRIVATE_BUCKET).remove([storagePath]).catch(() => undefined);
    throw err;
  }
}

export async function replaceMaterialPdf(params: {
  materialId: string;
  subjectId: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<MaterialWithSubject> {
  const validation = await validatePdfFile(params.file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid PDF file.');
  }

  const client = getSupabaseClient();
  const newPath = buildUniqueStoragePath(params.subjectId);

  params.onProgress?.(20);

  const { error: uploadError } = await client.storage
    .from(PRIVATE_BUCKET)
    .upload(newPath, params.file, {
      contentType: 'application/pdf',
      upsert: false,
      cacheControl: '3600',
    });

  if (uploadError) {
    throw new Error(`Replacement upload failed: ${uploadError.message}`);
  }

  params.onProgress?.(65);

  const originalFilename = params.file.name?.trim().toLowerCase().endsWith('.pdf')
    ? params.file.name.trim()
    : `${params.file.name?.trim() || 'document'}.pdf`;

  try {
    const data = await invokeEdgeFunction<{ material?: Record<string, unknown> }>(
      'admin-materials',
      {
        operation: 'replace_pdf',
        materialId: params.materialId,
        filePath: newPath,
        originalFilename,
        fileSize: params.file.size,
        mimeType: 'application/pdf',
      },
      {
        requireAuth: true,
        fallbackError: 'Failed to replace PDF.',
      }
    );

    if (!data?.material) {
      await client.storage.from(PRIVATE_BUCKET).remove([newPath]).catch(() => undefined);
      throw new Error('Failed to replace PDF.');
    }

    params.onProgress?.(100);
    return normalizeMaterial(data.material);
  } catch (err) {
    await client.storage.from(PRIVATE_BUCKET).remove([newPath]).catch(() => undefined);
    throw err;
  }
}

export async function updateMaterialMetadata(params: {
  actorId: string;
  materialId: string;
  title: string;
  subjectId: string;
  category: MaterialCategory;
}): Promise<MaterialWithSubject> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('materials')
    .update({
      title: params.title.trim(),
      subject_id: params.subjectId,
      category: params.category,
      updated_by: params.actorId,
    })
    .eq('id', params.materialId)
    .select('*, subject:subjects(id, name, slug, is_active)')
    .single();

  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: 'material.updated',
    entityType: 'material',
    entityId: params.materialId,
    metadata: { title: data.title, subject_id: data.subject_id, category: data.category },
  });

  return normalizeMaterial(data as Record<string, unknown>);
}

export async function publishMaterial(materialId: string): Promise<MaterialWithSubject> {
  const data = await invokeEdgeFunction<{ material?: Record<string, unknown> }>(
    'admin-materials',
    {
      operation: 'publish',
      materialId,
    },
    {
      requireAuth: true,
      fallbackError: 'Unable to publish material.',
    }
  );

  if (!data?.material) {
    throw new Error('Unable to publish material.');
  }

  return normalizeMaterial(data.material);
}

export async function unpublishMaterial(params: {
  actorId: string;
  materialId: string;
  title: string;
}): Promise<MaterialWithSubject> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('materials')
    .update({
      status: 'draft',
      updated_by: params.actorId,
    })
    .eq('id', params.materialId)
    .select('*, subject:subjects(id, name, slug, is_active)')
    .single();

  if (error) throw new Error(error.message);

  await recordActivityLog({
    actorId: params.actorId,
    action: 'material.unpublished',
    entityType: 'material',
    entityId: params.materialId,
    metadata: { title: params.title },
  });

  return normalizeMaterial(data as Record<string, unknown>);
}

export async function safeDeleteMaterial(materialId: string): Promise<{
  storageCleanupFailed?: boolean;
}> {
  const data = await invokeEdgeFunction<{ deleted?: boolean; storageCleanupFailed?: boolean }>(
    'admin-materials',
    {
      operation: 'delete',
      materialId,
    },
    {
      requireAuth: true,
      fallbackError: 'Failed to delete material.',
    }
  );

  return { storageCleanupFailed: Boolean(data?.storageCleanupFailed) };
}

export async function fetchActivityLogs(limit = 100): Promise<ActivityLog[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('activity_logs')
    .select('*, actor_profile:profiles(display_name)')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as ActivityLog[];
}

export async function fetchAdminDirectory(): Promise<{
  admins: AdminDirectoryEntry[];
  invitations: AdminInvitation[];
}> {
  const data = await invokeEdgeFunction<{
    admins?: AdminDirectoryEntry[];
    invitations?: AdminInvitation[];
  }>(
    'admin-manage',
    { operation: 'list' },
    { requireAuth: true, fallbackError: 'Failed to load administrators.' }
  );

  return {
    admins: data?.admins ?? [],
    invitations: data?.invitations ?? [],
  };
}

export async function inviteAdministrator(email: string): Promise<{
  invitation: AdminInvitation;
  acceptUrl: string;
  emailSent: boolean;
}> {
  return invokeEdgeFunction(
    'admin-invite',
    {
      operation: 'create',
      email: email.trim().toLowerCase(),
      origin: window.location.origin,
    },
    { requireAuth: true, fallbackError: 'Failed to send invitation.' }
  );
}

export async function resendAdminInvitation(invitationId: string): Promise<{
  invitation: AdminInvitation;
  acceptUrl: string;
  emailSent: boolean;
}> {
  return invokeEdgeFunction(
    'admin-invite',
    {
      operation: 'resend',
      invitationId,
      origin: window.location.origin,
    },
    { requireAuth: true, fallbackError: 'Failed to resend invitation.' }
  );
}

export async function revokeAdminInvitation(invitationId: string): Promise<void> {
  await invokeEdgeFunction(
    'admin-invite',
    {
      operation: 'revoke',
      invitationId,
    },
    { requireAuth: true, fallbackError: 'Failed to revoke invitation.' }
  );
}

export async function setAdminActiveStatus(
  targetUserId: string,
  isActive: boolean
): Promise<void> {
  await invokeEdgeFunction(
    'admin-manage',
    {
      operation: isActive ? 'reactivate' : 'deactivate',
      targetUserId,
    },
    { requireAuth: true, fallbackError: 'Failed to update administrator status.' }
  );
}

export async function triggerAdminPasswordReset(email: string): Promise<void> {
  await invokeEdgeFunction(
    'admin-manage',
    {
      operation: 'send_password_reset',
      email: email.trim().toLowerCase(),
      redirectTo: `${window.location.origin}/admin/reset-password`,
    },
    { requireAuth: true, fallbackError: 'Failed to send password reset.' }
  );
}

export async function acceptAdminInvitation(params: {
  token: string;
  displayName: string;
  password: string;
}): Promise<{ email: string }> {
  return invokeEdgeFunction(
    'accept-invite',
    {
      token: params.token,
      displayName: params.displayName.trim(),
      password: params.password,
    },
    { fallbackError: 'Failed to accept invitation.' }
  );
}

export async function bootstrapOwnerAccount(params: {
  email: string;
  displayName: string;
  password: string;
  bootstrapSecret: string;
}): Promise<void> {
  await invokeEdgeFunction(
    'bootstrap-owner',
    {
      email: params.email.trim().toLowerCase(),
      displayName: params.displayName.trim(),
      password: params.password,
      bootstrapSecret: params.bootstrapSecret,
    },
    { fallbackError: 'Failed to bootstrap owner account.' }
  );
}

export async function updateOwnDisplayName(userId: string, displayName: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('profiles')
    .update({ display_name: displayName.trim() })
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}
