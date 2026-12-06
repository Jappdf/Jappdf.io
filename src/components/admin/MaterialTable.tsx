import { Eye, FileText, Globe, Lock, Pencil, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { categoryLabel, formatBytes, formatDate } from '../../lib/format';
import type { MaterialWithSubject } from '../../types/database';

interface MaterialTableProps {
  materials: MaterialWithSubject[];
  onPreview: (material: MaterialWithSubject) => void;
  onEdit: (material: MaterialWithSubject) => void;
  onReplacePdf: (material: MaterialWithSubject) => void;
  onTogglePublish: (material: MaterialWithSubject) => void;
  onDelete: (material: MaterialWithSubject) => void;
  busyId?: string | null;
}

export function MaterialTable({
  materials,
  onPreview,
  onEdit,
  onReplacePdf,
  onTogglePublish,
  onDelete,
  busyId,
}: MaterialTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border-neutral bg-bg-surface shadow-subtle">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border-neutral bg-bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-text-muted">
              <th className="px-4 py-3">Document</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Size</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-neutral">
            {materials.map((material) => {
              const isBusy = busyId === material.id;
              const hasPdf = Boolean(material.file_path);
              const isPublished = material.status === 'published';

              return (
                <tr key={material.id} className="transition-colors hover:bg-bg-subtle/35">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="max-w-[240px] truncate font-medium text-text-primary">
                          {material.title}
                        </p>
                        {!hasPdf && (
                          <p className="text-xs text-warning">Metadata-only draft (no PDF yet)</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-text-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{material.subject?.name ?? '—'}</span>
                      {material.subject && !material.subject.is_active && (
                        <span className="rounded bg-bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                          Inactive
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-medium text-text-secondary">
                      {categoryLabel(material.category)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    {isPublished ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium text-warning">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Draft
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-text-secondary">
                    {formatBytes(material.file_size)}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-text-muted">
                    {isPublished
                      ? formatDate(material.published_at)
                      : formatDate(material.updated_at)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      {hasPdf && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onPreview(material)}
                          title="Preview PDF"
                          aria-label={`Preview ${material.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle hover:text-text-primary disabled:opacity-40"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEdit(material)}
                        title="Edit details"
                        aria-label={`Edit ${material.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle hover:text-text-primary disabled:opacity-40"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onReplacePdf(material)}
                        title={hasPdf ? 'Replace PDF' : 'Upload PDF'}
                        aria-label={
                          hasPdf ? `Replace PDF for ${material.title}` : `Upload PDF for ${material.title}`
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle hover:text-text-primary disabled:opacity-40"
                      >
                        {hasPdf ? (
                          <RefreshCw className="h-3.5 w-3.5" />
                        ) : (
                          <UploadCloud className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || (!isPublished && !hasPdf)}
                        onClick={() => onTogglePublish(material)}
                        title={
                          !hasPdf
                            ? 'Upload a valid PDF before publishing'
                            : isPublished
                            ? 'Unpublish to draft'
                            : 'Publish material'
                        }
                        className={`min-h-[32px] rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          isPublished
                            ? 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
                            : 'border-accent/40 bg-accent-soft text-accent hover:bg-accent hover:text-accent-text'
                        }`}
                      >
                        {isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDelete(material)}
                        title="Delete material"
                        aria-label={`Delete ${material.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-danger hover:bg-danger-soft disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
