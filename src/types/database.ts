export type AdminRole = 'OWNER' | 'ADMIN';
export type MaterialCategory = 'notes' | 'answers' | 'prev_answers';
export type MaterialStatus = 'draft' | 'published';
export type SubjectSemesterType = 'ongoing' | 'previous';

export interface Profile {
  user_id: string;
  display_name: string;
  created_at: string;
  updated_at: string;
}

export interface AdminRoleRecord {
  user_id: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  slug: string;
  description: string;
  semester_type?: SubjectSemesterType;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SubjectWithCount extends Subject {
  published_count: number;
}

export interface SubjectAdminSummary extends Subject {
  published_count: number;
  draft_count: number;
  total_count: number;
}

export interface Material {
  id: string;
  title: string;
  subject_id: string;
  category: MaterialCategory;
  file_path: string | null;
  original_filename: string | null;
  file_size: number | null;
  mime_type: string | null;
  status: MaterialStatus;
  published_at: string | null;
  uploaded_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface MaterialWithSubject extends Material {
  subject: Pick<Subject, 'id' | 'name' | 'slug' | 'is_active' | 'semester_type'> | null;
}

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor_profile?: Pick<Profile, 'display_name'> | null;
}

export interface AdminInvitation {
  id: string;
  email: string;
  role: AdminRole;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  invited_by: string;
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminDirectoryEntry {
  user_id: string;
  email: string | null;
  display_name: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
