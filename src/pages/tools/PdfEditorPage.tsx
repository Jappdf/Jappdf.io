import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FilePenLine,
  FileText,
  Loader2,
  RotateCw,
  ShieldCheck,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { formatBytes, readAndPreparePdfFile } from '../../lib/format';
import {
  getPdfPageThumbnails,
  saveEditedPdfPages,
  triggerBlobDownload,
  type PdfPageThumbnail,
  type PdfToolResult,
} from '../../lib/pdfTools';

interface EditablePage extends PdfPageThumbnail {
  addedRotation: number;
}

export function PdfEditorPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const [initialPages, setInitialPages] = useState<EditablePage[]>([]);
  const [pages, setPages] = useState<EditablePage[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [outputName, setOutputName] = useState('edited-document');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToolResult | null>(null);

  const handleFilePick = async (file: File | null) => {
    setError(null);
    setResult(null);
    setPages([]);
    setInitialPages([]);

    if (!file) {
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    const check = await readAndPreparePdfFile(file);
    if (!check.valid || !check.file) {
      setError(check.error ?? 'Invalid PDF file.');
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setSelectedFile(check.file);
    setOutputName(file.name.replace(/\.pdf$/i, '-edited'));
    setLoadingPages(true);

    try {
      const thumbs = await getPdfPageThumbnails(file);
      const editable = thumbs.map((t) => ({ ...t, addedRotation: 0 }));
      setInitialPages(editable);
      setPages(editable);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load PDF pages.');
      setSelectedFile(null);
    } finally {
      setLoadingPages(false);
    }
  };

  const handleChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    await handleFilePick(file);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    await handleFilePick(e.dataTransfer.files?.[0] ?? null);
  };

  const rotatePage = (index: number) => {
    setResult(null);
    setPages((prev) =>
      prev.map((page, i) =>
        i === index ? { ...page, addedRotation: (page.addedRotation + 90) % 360 } : page
      )
    );
  };

  const movePage = (index: number, delta: -1 | 1) => {
    setResult(null);
    setPages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removePage = (index: number) => {
    if (pages.length <= 1) return;
    setResult(null);
    setPages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleReset = () => {
    setPages(initialPages);
    setResult(null);
    setError(null);
  };

  const handleSave = async () => {
    if (!selectedFile || pages.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setResult(null);

    try {
      const out = await saveEditedPdfPages(
        selectedFile,
        pages.map((p) => ({
          originalIndex: p.originalIndex,
          addedRotation: p.addedRotation,
        }))
      );
      setResult(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export edited PDF.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-neutral pb-5">
        <div>
          <Link
            to="/tools"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Tools</span>
          </Link>
          <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
            PDF Editor
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Reorder pages, fix rotated scans, or remove unwanted sheets while keeping sharp vector quality.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-700 dark:text-rose-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Runs locally</span>
        </span>
      </div>

      {!selectedFile ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-11 text-center transition-colors ${
            dragging
              ? 'border-accent bg-accent-soft/50'
              : 'border-border-strong bg-bg-surface hover:border-accent/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf,application/x-pdf"
            onChange={handleChange}
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          />
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/12 text-rose-700 dark:text-rose-300">
            <FilePenLine className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to choose a PDF or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">Rotate, reorder, or remove PDF pages locally</p>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-page px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text-primary">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-text-muted">
                  {formatBytes(selectedFile.size)} · Keeping {pages.length} of{' '}
                  {initialPages.length} pages
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                disabled={loadingPages || saving}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-border-neutral px-2.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => handleFilePick(null)}
                aria-label="Remove PDF"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {loadingPages ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Loading PDF pages...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {pages.map((page, index) => (
                <div
                  key={`${page.originalIndex}-${index}`}
                  className="flex flex-col justify-between rounded-xl border border-border-neutral bg-bg-page p-2.5"
                >
                  <div className="flex h-36 items-center justify-center overflow-hidden rounded-lg border border-border-neutral bg-white p-2">
                    {page.previewUrl ? (
                      <img
                        src={page.previewUrl}
                        alt={`Page ${page.pageNumber}`}
                        style={{ transform: `rotate(${page.addedRotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform duration-150"
                      />
                    ) : (
                      <div className="text-center text-xs text-text-muted">
                        Page {page.pageNumber}
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-text-muted">
                    <span>
                      Page {index + 1} (orig #{page.pageNumber})
                    </span>
                    {page.addedRotation > 0 && <span>{page.addedRotation}°</span>}
                  </div>

                  <div className="mt-2 grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      disabled={index === 0 || saving}
                      onClick={() => movePage(index, -1)}
                      aria-label={`Move page ${page.pageNumber} earlier`}
                      className="flex h-7 items-center justify-center rounded border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={index === pages.length - 1 || saving}
                      onClick={() => movePage(index, 1)}
                      aria-label={`Move page ${page.pageNumber} later`}
                      className="flex h-7 items-center justify-center rounded border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => rotatePage(index)}
                      aria-label={`Rotate page ${page.pageNumber}`}
                      className="flex h-7 items-center justify-center rounded border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={pages.length <= 1 || saving}
                      onClick={() => removePage(index)}
                      aria-label={`Delete page ${page.pageNumber}`}
                      className="flex h-7 items-center justify-center rounded border border-border-neutral bg-bg-surface text-danger hover:bg-danger-soft disabled:opacity-35"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-border-neutral pt-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label htmlFor="pdf-edit-filename" className="mb-1 block text-xs font-medium">
                Output filename
              </label>
              <input
                id="pdf-edit-filename"
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="min-h-[40px] w-full max-w-xs rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={saving || loadingPages || pages.length === 0}
              onClick={handleSave}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{saving ? 'Exporting PDF...' : `Save Edited PDF (${pages.length} pages)`}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {result && (
        <div className="flex flex-col gap-4 rounded-2xl border border-accent/30 bg-accent-soft/50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <div>
              <p className="text-sm font-semibold text-text-primary">
                Edited PDF ready ({result.pageCount} pages)
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                Output size: {formatBytes(result.outputSize)} · Vector text preserved
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              triggerBlobDownload(result.pdfBytes, outputName.trim() || 'edited-document')
            }
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Edited PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
