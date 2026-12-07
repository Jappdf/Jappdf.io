import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Search, X } from 'lucide-react';
import { MaterialTable } from '../../components/admin/MaterialTable';
import { PDFPreview } from '../../components/admin/PDFPreview';
import { PDFUploader } from '../../components/admin/PDFUploader';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { MATERIAL_CATEGORY_OPTIONS } from '../../lib/format';
import {
  fetchAllMaterialsAdmin,
  fetchAllSubjectsAdmin,
  publishMaterial,
  replaceMaterialPdf,
  safeDeleteMaterial,
  unpublishMaterial,
  updateMaterialMetadata,
  uploadMaterialWithPdf,
} from '../../services/adminService';
import { requestSignedPdfUrl } from '../../services/publicLibrary';
import type {
  MaterialCategory,
  MaterialWithSubject,
  SubjectAdminSummary,
} from '../../types/database';

export function MaterialsPage() {
  const { admin } = useAuth();

  const [materials, setMaterials] = useState<MaterialWithSubject[]>([]);
  const [subjects, setSubjects] = useState<SubjectAdminSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<'updated_desc' | 'published_desc' | 'title_asc'>(
    'updated_desc'
  );

  // Preview modal
  const [previewMaterial, setPreviewMaterial] = useState<MaterialWithSubject | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Edit modal
  const [editMaterial, setEditMaterial] = useState<MaterialWithSubject | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubjectId, setEditSubjectId] = useState('');
  const [editCategory, setEditCategory] = useState<MaterialCategory>('notes');
  const [savingEdit, setSavingEdit] = useState(false);

  // Replace / Attach PDF modal
  const [replaceTarget, setReplaceTarget] = useState<MaterialWithSubject | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [replaceProgress, setReplaceProgress] = useState<number | null>(null);
  const [replacing, setReplacing] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<MaterialWithSubject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mats, subjs] = await Promise.all([
        fetchAllMaterialsAdmin(),
        fetchAllSubjectsAdmin(),
      ]);
      setMaterials(mats);
      setSubjects(subjs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = materials.filter((item) => {
      if (subjectFilter !== 'all' && item.subject_id !== subjectFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (dateFilter) {
        const refDate = (item.published_at || item.created_at).slice(0, 10);
        if (refDate < dateFilter) return false;
      }
      if (q) {
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchSubj = item.subject?.name.toLowerCase().includes(q) ?? false;
        const matchFile = item.original_filename?.toLowerCase().includes(q) ?? false;
        if (!matchTitle && !matchSubj && !matchFile) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title_asc') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'published_desc') {
        return (b.published_at ?? '').localeCompare(a.published_at ?? '');
      }
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [materials, search, subjectFilter, categoryFilter, statusFilter, dateFilter, sortBy]);

  const handleOpenPreview = async (mat: MaterialWithSubject) => {
    setPreviewMaterial(mat);
    setPreviewUrl(null);
    setLoadingPreview(true);
    setActionError(null);
    try {
      const res = await requestSignedPdfUrl(mat.id, { adminPreview: true });
      setPreviewUrl(res.signedUrl);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to preview PDF.');
      setPreviewMaterial(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleOpenEdit = (mat: MaterialWithSubject) => {
    setEditMaterial(mat);
    setEditTitle(mat.title);
    setEditSubjectId(mat.subject_id);
    setEditCategory(mat.category);
    setActionError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!admin || !editMaterial || savingEdit) return;
    setSavingEdit(true);
    setActionError(null);
    try {
      await updateMaterialMetadata({
        actorId: admin.userId,
        materialId: editMaterial.id,
        title: editTitle,
        subjectId: editSubjectId,
        category: editCategory,
      });
      setEditMaterial(null);
      setActionSuccess('Material details updated.');
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update material.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmReplace = async (e: FormEvent) => {
    e.preventDefault();
    if (!admin || !replaceTarget || !replacementFile || replacing) return;
    setReplacing(true);
    setReplaceProgress(10);
    setActionError(null);

    try {
      if (replaceTarget.file_path) {
        await replaceMaterialPdf({
          materialId: replaceTarget.id,
          subjectId: replaceTarget.subject_id,
          file: replacementFile,
          onProgress: (pct) => setReplaceProgress(pct),
        });
        setActionSuccess(`Replaced PDF for "${replaceTarget.title}".`);
      } else {
        await uploadMaterialWithPdf({
          actorId: admin.userId,
          existingMaterialId: replaceTarget.id,
          title: replaceTarget.title,
          subjectId: replaceTarget.subject_id,
          category: replaceTarget.category,
          file: replacementFile,
          publishImmediately: false,
          onProgress: (pct) => setReplaceProgress(pct),
        });
        setActionSuccess(`Attached PDF to draft "${replaceTarget.title}".`);
      }

      setReplaceTarget(null);
      setReplacementFile(null);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to replace PDF.');
    } finally {
      setReplacing(false);
      setReplaceProgress(null);
    }
  };

  const handleTogglePublish = async (mat: MaterialWithSubject) => {
    if (!admin) return;
    setBusyId(mat.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      if (mat.status === 'published') {
        await unpublishMaterial({
          actorId: admin.userId,
          materialId: mat.id,
          title: mat.title,
        });
        setActionSuccess(`"${mat.title}" moved to drafts.`);
      } else {
        await publishMaterial(mat.id);
        setActionSuccess(`"${mat.title}" is now published.`);
      }
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to change publication status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await safeDeleteMaterial(deleteTarget.id);
      setActionSuccess(
        res.storageCleanupFailed
          ? `"${deleteTarget.title}" was unpublished and removed from the library, though storage cleanup reported a warning.`
          : `"${deleteTarget.title}" was deleted safely.`
      );
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete material.');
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
            All Materials
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Filter, edit, preview, replace PDFs, publish drafts, or safely remove materials.
          </p>
        </div>

        <Link
          to="/admin/upload"
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Upload PDF</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, subject, filename..."
            aria-label="Search materials"
            className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page pl-9 pr-3 text-sm focus:border-accent focus:outline-none"
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Filter by subject"
          className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
        >
          <option value="all">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
        >
          <option value="all">All categories</option>
          {MATERIAL_CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>

        <div className="flex gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="From date"
            title="Filter from date"
            className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-2.5 text-xs focus:border-accent focus:outline-none"
          />
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'updated_desc' | 'published_desc' | 'title_asc')
            }
            aria-label="Sort materials"
            className="min-h-[40px] rounded-lg border border-border-neutral bg-bg-page px-2.5 text-xs focus:border-accent focus:outline-none"
          >
            <option value="updated_desc">Updated</option>
            <option value="published_desc">Published</option>
            <option value="title_asc">A–Z</option>
          </select>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={loadData} />}
      {actionError && <ErrorState title="Operation failed" message={actionError} />}
      {actionSuccess && (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          {actionSuccess}
        </p>
      )}

      {loading ? (
        <LoadingState message="Loading materials..." />
      ) : filteredMaterials.length === 0 ? (
        <EmptyState
          title="No matching materials"
          description="Try clearing a filter or upload a new study document."
        />
      ) : (
        <MaterialTable
          materials={filteredMaterials}
          busyId={busyId}
          onPreview={handleOpenPreview}
          onEdit={handleOpenEdit}
          onReplacePdf={(mat) => {
            setReplaceTarget(mat);
            setReplacementFile(null);
            setActionError(null);
          }}
          onTogglePublish={handleTogglePublish}
          onDelete={(mat) => setDeleteTarget(mat)}
        />
      )}

      {/* Preview Modal */}
      {previewMaterial && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setPreviewMaterial(null)}
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-elevated">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="truncate font-serif-heading text-xl font-semibold">
                {previewMaterial.title}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                aria-label="Close preview"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {loadingPreview ? (
              <LoadingState message="Authorizing private PDF preview..." />
            ) : (
              <PDFPreview url={previewUrl} title={previewMaterial.title} />
            )}
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editMaterial && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => !savingEdit && setEditMaterial(null)}
          />
          <form
            onSubmit={handleSaveEdit}
            className="relative z-10 w-full max-w-md space-y-4 rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-elevated"
          >
            <h2 className="font-serif-heading text-xl font-semibold">Edit Material Details</h2>

            <div>
              <label htmlFor="edit-title" className="mb-1.5 block text-sm font-medium">
                Title
              </label>
              <input
                id="edit-title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="edit-subject" className="mb-1.5 block text-sm font-medium">
                Subject
              </label>
              <select
                id="edit-subject"
                value={editSubjectId}
                onChange={(e) => setEditSubjectId(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-category" className="mb-1.5 block text-sm font-medium">
                Category
              </label>
              <select
                id="edit-category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as MaterialCategory)}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                {MATERIAL_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditMaterial(null)}
                className="min-h-[40px] rounded-lg border border-border-neutral px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
              >
                {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Replace / Attach PDF Modal */}
      {replaceTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => !replacing && setReplaceTarget(null)}
          />
          <form
            onSubmit={handleConfirmReplace}
            className="relative z-10 max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-elevated"
          >
            <h2 className="font-serif-heading text-xl font-semibold">
              {replaceTarget.file_path ? 'Replace PDF File' : 'Upload PDF to Draft'}
            </h2>
            <p className="text-sm text-text-secondary">
              Document: <span className="font-medium text-text-primary">{replaceTarget.title}</span>.
              {replaceTarget.file_path
                ? ' The existing PDF stays available unless the replacement upload and verification succeed.'
                : ' Once uploaded, you can review and publish this draft.'}
            </p>

            <PDFUploader
              selectedFile={replacementFile}
              onFileSelect={setReplacementFile}
              disabled={replacing}
              progress={replaceProgress}
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={replacing}
                onClick={() => setReplaceTarget(null)}
                className="min-h-[40px] rounded-lg border border-border-neutral px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={replacing || !replacementFile}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-55"
              >
                {replacing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{replaceTarget.file_path ? 'Verify & Replace PDF' : 'Upload PDF'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Safe Delete Confirmation */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete material?"
        description={`"${deleteTarget?.title ?? ''}" will be immediately removed from public access and its stored PDF file will be deleted.`}
        confirmLabel="Delete permanently"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
