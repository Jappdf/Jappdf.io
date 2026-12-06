import { getSupabaseClient, invokeEdgeFunction, isSupabaseConfigured } from '../lib/supabase';
import { categoryLabel } from '../lib/format';
import type {
  MaterialCategory,
  MaterialWithSubject,
  Subject,
  SubjectSemesterType,
  SubjectWithCount,
} from '../types/database';

function normalizeSemesterType(value: unknown): SubjectSemesterType {
  return value === 'previous' ? 'previous' : 'ongoing';
}

function normalizeMaterialRow(row: Record<string, unknown>): MaterialWithSubject {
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
          semester_type: normalizeSemesterType(subjectObj.semester_type),
        }
      : null,
  };
}

export async function fetchActiveSubjects(): Promise<SubjectWithCount[]> {
  if (!isSupabaseConfigured) return [];
  const client = getSupabaseClient();

  const [{ data: subjects, error: subjError }, { data: materialCounts, error: matError }] =
    await Promise.all([
      client
        .from('subjects')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      client
        .from('materials')
        .select('subject_id')
        .eq('status', 'published')
        .is('deleted_at', null),
    ]);

  if (subjError) throw new Error(subjError.message);
  if (matError) throw new Error(matError.message);

  const countMap = new Map<string, number>();
  for (const row of materialCounts ?? []) {
    const sid = String(row.subject_id);
    countMap.set(sid, (countMap.get(sid) ?? 0) + 1);
  }

  return ((subjects ?? []) as Subject[]).map((subject) => ({
    ...subject,
    semester_type: normalizeSemesterType(subject.semester_type),
    published_count: countMap.get(subject.id) ?? 0,
  }));
}

export async function fetchPreviousSemesterMaterials(): Promise<MaterialWithSubject[]> {
  if (!isSupabaseConfigured) return [];
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('materials')
    .select('*, subject:subjects!inner(id, name, slug, is_active, semester_type)')
    .eq('status', 'published')
    .is('deleted_at', null)
    .eq('subject.is_active', true)
    .order('published_at', { ascending: false, nullsFirst: false });

  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((row) => normalizeMaterialRow(row as Record<string, unknown>))
    .filter(
      (item) =>
        item.category === 'prev_answers' || item.subject?.semester_type === 'previous'
    );
}

export async function fetchSubjectWithMaterials(slug: string): Promise<{
  subject: Subject | null;
  materials: MaterialWithSubject[];
}> {
  if (!isSupabaseConfigured) {
    return { subject: null, materials: [] };
  }
  const client = getSupabaseClient();

  const { data: subject, error: subjError } = await client
    .from('subjects')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (subjError) throw new Error(subjError.message);
  if (!subject) return { subject: null, materials: [] };

  const { data: materials, error: matError } = await client
    .from('materials')
    .select(
      '*, subject:subjects!inner(id, name, slug, is_active)'
    )
    .eq('subject_id', subject.id)
    .eq('status', 'published')
    .is('deleted_at', null)
    .order('published_at', { ascending: false, nullsFirst: false });

  if (matError) throw new Error(matError.message);

  return {
    subject: subject as Subject,
    materials: (materials ?? []).map((row) =>
      normalizeMaterialRow(row as Record<string, unknown>)
    ),
  };
}

export async function fetchRecentlyAddedMaterials(limit = 5): Promise<MaterialWithSubject[]> {
  if (!isSupabaseConfigured) return [];
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('materials')
    .select('*, subject:subjects!inner(id, name, slug, is_active)')
    .eq('status', 'published')
    .is('deleted_at', null)
    .eq('subject.is_active', true)
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => normalizeMaterialRow(row as Record<string, unknown>));
}

export async function searchPublishedMaterials(
  query: string,
  sort: 'recent' | 'alpha' = 'recent'
): Promise<MaterialWithSubject[]> {
  if (!isSupabaseConfigured) return [];
  const client = getSupabaseClient();
  const trimmed = query.trim().toLowerCase();

  let request = client
    .from('materials')
    .select('*, subject:subjects!inner(id, name, slug, is_active)')
    .eq('status', 'published')
    .is('deleted_at', null)
    .eq('subject.is_active', true);

  if (sort === 'alpha') {
    request = request.order('title', { ascending: true });
  } else {
    request = request.order('published_at', { ascending: false, nullsFirst: false });
  }

  const { data, error } = await request;
  if (error) throw new Error(error.message);

  const normalized = (data ?? []).map((row) =>
    normalizeMaterialRow(row as Record<string, unknown>)
  );

  if (!trimmed) return normalized;

  return normalized.filter((item) => {
    const titleMatch = item.title.toLowerCase().includes(trimmed);
    const subjectMatch = item.subject?.name.toLowerCase().includes(trimmed) ?? false;
    const categoryText = categoryLabel(item.category).toLowerCase();
    const categoryMatch =
      categoryText.includes(trimmed) || item.category.toLowerCase().includes(trimmed);
    return titleMatch || subjectMatch || categoryMatch;
  });
}

export async function fetchPublishedMaterialsByIds(
  ids: string[]
): Promise<MaterialWithSubject[]> {
  if (!isSupabaseConfigured || ids.length === 0) return [];
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('materials')
    .select('*, subject:subjects!inner(id, name, slug, is_active)')
    .in('id', ids)
    .eq('status', 'published')
    .is('deleted_at', null)
    .eq('subject.is_active', true);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => normalizeMaterialRow(row as Record<string, unknown>));
}

export async function fetchPublishedMaterialForReader(
  materialId: string
): Promise<MaterialWithSubject | null> {
  if (!isSupabaseConfigured) return null;
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('materials')
    .select('*, subject:subjects!inner(id, name, slug, is_active)')
    .eq('id', materialId)
    .eq('status', 'published')
    .is('deleted_at', null)
    .eq('subject.is_active', true)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return normalizeMaterialRow(data as Record<string, unknown>);
}

export interface SignedPdfUrlResponse {
  signedUrl: string;
  expiresIn: number;
  filename: string;
}

export async function requestSignedPdfUrl(
  materialId: string,
  options: { download?: boolean; adminPreview?: boolean } = {}
): Promise<SignedPdfUrlResponse> {
  const data = await invokeEdgeFunction<SignedPdfUrlResponse>(
    'get-pdf-url',
    {
      materialId,
      download: Boolean(options.download),
      adminPreview: Boolean(options.adminPreview),
    },
    {
      requireAuth: Boolean(options.adminPreview),
      fallbackError: 'Failed to authorize PDF access.',
    }
  );

  if (!data || typeof data.signedUrl !== 'string') {
    throw new Error('PDF access URL was not returned by the server.');
  }

  return data;
}

export async function downloadMaterialPdf(
  materialId: string,
  fallbackFilename?: string | null,
  options: { adminPreview?: boolean } = {}
): Promise<void> {
  const { signedUrl, filename } = await requestSignedPdfUrl(materialId, {
    download: true,
    adminPreview: options.adminPreview,
  });

  const link = document.createElement('a');
  link.href = signedUrl;
  link.download = filename || fallbackFilename || 'document.pdf';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
