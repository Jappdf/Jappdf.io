import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { slugify } from '../../lib/format';
import {
  createSubject,
  deleteEmptySubject,
  fetchAllSubjectsAdmin,
  toggleSubjectActive,
  updateSubject,
} from '../../services/adminService';
import type { SubjectAdminSummary, SubjectSemesterType } from '../../types/database';

export function SubjectsPage() {
  const { admin } = useAuth();
  const [subjects, setSubjects] = useState<SubjectAdminSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Form state (used for create & edit)
  const [editingSubject, setEditingSubject] = useState<SubjectAdminSummary | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [semesterType, setSemesterType] = useState<SubjectSemesterType>('ongoing');
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SubjectAdminSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSubjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllSubjectsAdmin();
      setSubjects(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const openCreateForm = () => {
    setEditingSubject(null);
    setName('');
    setSlug('');
    setSlugManuallyEdited(false);
    setDescription('');
    setSemesterType('ongoing');
    setSortOrder((subjects[subjects.length - 1]?.sort_order ?? 0) + 10);
    setIsActive(true);
    setActionError(null);
    setShowForm(true);
  };

  const openEditForm = (subj: SubjectAdminSummary) => {
    setEditingSubject(subj);
    setName(subj.name);
    setSlug(subj.slug);
    setSlugManuallyEdited(true);
    setDescription(subj.description);
    setSemesterType(subj.semester_type === 'previous' ? 'previous' : 'ongoing');
    setSortOrder(subj.sort_order);
    setIsActive(subj.is_active);
    setActionError(null);
    setShowForm(true);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugManuallyEdited) {
      setSlug(slugify(val));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!admin || saving) return;

    const cleanSlug = slugify(slug || name);
    if (!name.trim() || !cleanSlug) {
      setActionError('Subject name and valid URL slug are required.');
      return;
    }

    setSaving(true);
    setActionError(null);

    try {
      if (editingSubject) {
        await updateSubject({
          actorId: admin.userId,
          id: editingSubject.id,
          name,
          slug: cleanSlug,
          description,
          semesterType,
          sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
          isActive,
        });
      } else {
        await createSubject({
          actorId: admin.userId,
          name,
          slug: cleanSlug,
          description,
          semesterType,
          sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
          isActive,
        });
      }
      setShowForm(false);
      await loadSubjects();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save subject.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (subj: SubjectAdminSummary) => {
    if (!admin) return;
    setActionError(null);
    try {
      await toggleSubjectActive({ actorId: admin.userId, subject: subj });
      await loadSubjects();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update subject status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!admin || !deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteEmptySubject({ actorId: admin.userId, subject: deleteTarget });
      setDeleteTarget(null);
      await loadSubjects();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete subject.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border-neutral pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
            Manage Subjects
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Organize subjects, update descriptions and order, or deactivate subjects without losing
            their documents.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Subject</span>
        </button>
      </div>

      {error && <ErrorState message={error} onRetry={loadSubjects} />}
      {actionError && <ErrorState title="Action could not be completed" message={actionError} />}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-border-neutral bg-bg-surface p-5 shadow-subtle sm:p-6"
        >
          <h2 className="font-serif-heading text-xl font-semibold">
            {editingSubject ? `Edit "${editingSubject.name}"` : 'Create New Subject'}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="subj-name" className="mb-1.5 block text-sm font-medium">
                Subject name
              </label>
              <input
                id="subj-name"
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
                placeholder="e.g. Data Structures & Algorithms"
              />
            </div>

            <div>
              <label htmlFor="subj-slug" className="mb-1.5 block text-sm font-medium">
                URL slug
              </label>
              <input
                id="subj-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setSlug(e.target.value);
                }}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 font-mono text-sm focus:border-accent focus:outline-none"
                placeholder="data-structures-algorithms"
              />
            </div>
          </div>

          <div>
            <label htmlFor="subj-desc" className="mb-1.5 block text-sm font-medium">
              Description
            </label>
            <textarea
              id="subj-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
              placeholder="Brief overview of what notes and exam answers belong here."
            />
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <label htmlFor="subj-semester" className="mb-1.5 block text-sm font-medium">
                Semester group
              </label>
              <select
                id="subj-semester"
                value={semesterType}
                onChange={(e) => setSemesterType(e.target.value as SubjectSemesterType)}
                className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-page px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
              >
                <option value="ongoing">Ongoing Semester</option>
                <option value="previous">Previous Semester</option>
              </select>
            </div>

            <div>
              <label htmlFor="subj-order" className="mb-1.5 block text-sm font-medium">
                Display order
              </label>
              <input
                id="subj-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="min-h-[40px] w-28 rounded-lg border border-border-neutral bg-bg-page px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
              />
            </div>

            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              <span>Active (visible to students)</span>
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowForm(false)}
              className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-page px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingSubject ? 'Save changes' : 'Create subject'}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <LoadingState message="Loading subjects..." />
      ) : subjects.length === 0 ? (
        <EmptyState
          title="No subjects created yet"
          description="Create your first subject so administrators can organize uploaded notes and exam answers."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border-neutral bg-bg-surface shadow-subtle">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-neutral bg-bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Materials</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-neutral">
                {subjects.map((subj) => (
                  <tr key={subj.id} className="hover:bg-bg-subtle/35">
                    <td className="px-4 py-3.5 font-mono text-xs text-text-muted">
                      {subj.sort_order}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-text-primary">{subj.name}</p>
                      {subj.description && (
                        <p className="max-w-xs truncate text-xs text-text-muted">
                          {subj.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          subj.semester_type === 'previous'
                            ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                            : 'bg-bg-subtle text-text-secondary'
                        }`}
                      >
                        {subj.semester_type === 'previous' ? 'Previous' : 'Ongoing'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-text-secondary">
                      {subj.slug}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-text-secondary">
                      {subj.published_count} published · {subj.draft_count} draft
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          subj.is_active
                            ? 'bg-accent-soft text-accent'
                            : 'bg-bg-subtle text-text-muted'
                        }`}
                      >
                        {subj.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(subj)}
                          title="Edit subject"
                          aria-label={`Edit ${subj.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(subj)}
                          title={subj.is_active ? 'Deactivate subject' : 'Activate subject'}
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-border-neutral bg-bg-page px-2.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
                        >
                          {subj.is_active ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>Deactivate</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={subj.total_count > 0}
                          onClick={() => setDeleteTarget(subj)}
                          title={
                            subj.total_count > 0
                              ? 'Cannot delete a subject with materials — deactivate instead'
                              : 'Delete empty subject'
                          }
                          aria-label={`Delete ${subj.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-danger hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete empty subject?"
        description={`This will permanently remove "${deleteTarget?.name ?? ''}". This action cannot be undone.`}
        confirmLabel="Delete subject"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
