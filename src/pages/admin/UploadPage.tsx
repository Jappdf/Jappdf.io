import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, Loader2, Lock, Send } from 'lucide-react';
import { PDFPreview } from '../../components/admin/PDFPreview';
import { PDFUploader } from '../../components/admin/PDFUploader';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { MATERIAL_CATEGORY_OPTIONS } from '../../lib/format';
import {
  createMetadataDraft,
  fetchAllSubjectsAdmin,
  uploadMaterialWithPdf,
} from '../../services/adminService';
import type { MaterialCategory, SubjectAdminSummary } from '../../types/database';

export function UploadPage() {
  const { admin } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<SubjectAdminSummary[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('notes');
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const [submittingMode, setSubmittingMode] = useState<'draft' | 'publish' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    id: string;
    title: string;
    published: boolean;
  } | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoadingSubjects(true);
      setLoadError(null);
      try {
        const list = await fetchAllSubjectsAdmin();
        setSubjects(list);
        if (list.length > 0) {
          setSubjectId(list[0].id);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load subjects.');
      } finally {
        setLoadingSubjects(false);
      }
    };
    load();
  }, []);

  const handleSave = async (publishImmediately: boolean) => {
    if (!admin || submittingMode) return;

    if (!subjectId) {
      setSubmitError('Please select a subject.');
      return;
    }
    if (!title.trim()) {
      setSubmitError('Please enter a material title.');
      return;
    }
    if (publishImmediately && !selectedFile) {
      setSubmitError('A verified PDF file is required before publishing. Save as a draft without a PDF instead.');
      return;
    }

    setSubmitError(null);
    setSuccessInfo(null);
    setSubmittingMode(publishImmediately ? 'publish' : 'draft');
    setUploadProgress(selectedFile ? 5 : null);

    try {
      if (!selectedFile) {
        // Metadata-only draft
        const created = await createMetadataDraft({
          actorId: admin.userId,
          title,
          subjectId,
          category,
        });
        setSuccessInfo({ id: created.id, title: created.title, published: false });
      } else {
        const created = await uploadMaterialWithPdf({
          actorId: admin.userId,
          title,
          subjectId,
          category,
          file: selectedFile,
          publishImmediately,
          onProgress: (pct) => setUploadProgress(pct),
        });
        setSuccessInfo({
          id: created.id,
          title: created.title,
          published: created.status === 'published',
        });
      }

      setTitle('');
      setSelectedFile(null);
      setShowPreview(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSubmittingMode(null);
      setUploadProgress(null);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSave(true);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">Upload PDF</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Upload a verified PDF to publish immediately or keep privately as a draft. You can also
          save a metadata-only draft and attach the PDF later.
        </p>
      </div>

      {loadError && <ErrorState message={loadError} />}

      {loadingSubjects ? (
        <LoadingState message="Loading subjects..." />
      ) : subjects.length === 0 ? (
        <ErrorState
          title="No subjects available"
          message="Create at least one subject before uploading materials."
        />
      ) : (
        <form
          onSubmit={handleFormSubmit}
          className="space-y-6 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle sm:p-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="upload-subject" className="mb-1.5 block text-sm font-medium">
                Subject
              </label>
              <select
                id="upload-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                disabled={Boolean(submittingMode)}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.name} {!subj.is_active ? '(Inactive)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="upload-category" className="mb-1.5 block text-sm font-medium">
                Category
              </label>
              <select
                id="upload-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                disabled={Boolean(submittingMode)}
                className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                {MATERIAL_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="upload-title" className="mb-1.5 block text-sm font-medium">
              Material title
            </label>
            <input
              id="upload-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={Boolean(submittingMode)}
              placeholder="e.g. Unit 3 — Eigenvalues and Diagonalization Notes"
              className="min-h-[42px] w-full rounded-lg border border-border-neutral bg-bg-page px-3.5 py-2 text-sm focus:border-accent focus:outline-none"
            />
          </div>

          <PDFUploader
            selectedFile={selectedFile}
            onFileSelect={(file) => {
              setSelectedFile(file);
              if (!file) setShowPreview(false);
            }}
            disabled={Boolean(submittingMode)}
            progress={uploadProgress}
            label="PDF File (optional for metadata-only draft)"
          />

          {selectedFile && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowPreview((p) => !p)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-3.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showPreview ? 'Hide PDF preview' : 'Preview before publishing'}</span>
              </button>

              {showPreview && <PDFPreview file={selectedFile} title={title || selectedFile.name} />}
            </div>
          )}

          {submitError && (
            <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
              {submitError}
            </p>
          )}

          {successInfo && (
            <div className="flex flex-col gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {successInfo.published
                    ? `"${successInfo.title}" uploaded and published.`
                    : `"${successInfo.title}" saved privately as a draft.`}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => navigate('/admin/materials')}
                  className="underline"
                >
                  View in All Materials
                </button>
                {successInfo.published && (
                  <Link to={`/reader/${successInfo.id}`} className="underline">
                    Open in Reader
                  </Link>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-border-neutral pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={Boolean(submittingMode)}
              onClick={() => handleSave(false)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-5 py-2.5 text-sm font-medium text-text-primary transition-colors hover:bg-bg-subtle disabled:opacity-60"
            >
              {submittingMode === 'draft' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {submittingMode === 'draft' ? 'Saving draft...' : 'Save as Draft'}
              </span>
            </button>

            <button
              type="submit"
              disabled={Boolean(submittingMode) || !selectedFile}
              title={!selectedFile ? 'Attach a valid PDF file to publish' : undefined}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-text transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submittingMode === 'publish' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {submittingMode === 'publish' ? 'Publishing...' : 'Publish Material'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
