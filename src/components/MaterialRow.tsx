import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Download, Eye, FileText, Loader2 } from 'lucide-react';
import { categoryLabel, formatBytes, formatDate } from '../lib/format';
import { isFavorite, toggleFavorite } from '../lib/localLibrary';
import { downloadMaterialPdf } from '../services/publicLibrary';
import type { MaterialWithSubject } from '../types/database';

interface MaterialRowProps {
  material: MaterialWithSubject;
  showSubject?: boolean;
  onFavoriteChange?: (materialId: string, favorited: boolean) => void;
}

export function MaterialRow({
  material,
  showSubject = false,
  onFavoriteChange,
}: MaterialRowProps) {
  const [favorited, setFavorited] = useState(() => isFavorite(material.id));
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleToggleFavorite = () => {
    const next = toggleFavorite({
      id: material.id,
      title: material.title,
      category: material.category,
      subjectName: material.subject?.name ?? 'Subject',
      subjectSlug: material.subject?.slug ?? '',
      fileSize: material.file_size,
      publishedAt: material.published_at,
    });
    setFavorited(next);
    onFavoriteChange?.(material.id, next);
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadMaterialPdf(material.id, material.original_filename ?? `${material.title}.pdf`);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to download PDF.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle transition-colors hover:border-border-strong sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border-neutral bg-bg-subtle text-accent">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="font-serif-heading text-lg font-medium leading-snug text-text-primary">
              {material.title}
            </h3>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 font-medium ${
                  material.category === 'notes'
                    ? 'bg-accent-soft text-accent'
                    : 'bg-ice-soft text-ice-text'
                }`}
              >
                {categoryLabel(material.category)}
              </span>

              {showSubject && material.subject && (
                <Link
                  to={`/library/${material.subject.slug}`}
                  className="font-medium text-text-secondary hover:text-accent hover:underline"
                >
                  {material.subject.name}
                </Link>
              )}

              <span>{formatBytes(material.file_size)}</span>
              <span aria-hidden="true">·</span>
              <span>Published {formatDate(material.published_at)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-label={favorited ? 'Remove from favorites' : 'Save to favorites'}
            aria-pressed={favorited}
            title={favorited ? 'Remove from favorites' : 'Save to favorites'}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              favorited
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle hover:text-text-primary'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${favorited ? 'fill-current' : ''}`} aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{favorited ? 'Saved' : 'Save'}</span>
          </button>

          <Link
            to={`/reader/${material.id}`}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-text transition-colors hover:bg-accent-hover sm:text-sm"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View PDF</span>
          </Link>

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-border-neutral bg-bg-page px-3.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-bg-subtle disabled:opacity-60 sm:text-sm"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{downloading ? 'Preparing...' : 'Download'}</span>
          </button>
        </div>
      </div>

      {downloadError && (
        <p role="alert" className="mt-2.5 text-xs text-danger">
          {downloadError}
        </p>
      )}
    </article>
  );
}
