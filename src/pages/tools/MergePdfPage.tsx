import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  Files,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatBytes, readAndPreparePdfFile } from '../../lib/format';
import { mergePdfFiles, triggerBlobDownload, type PdfToolResult } from '../../lib/pdfTools';

interface QueuedPdf {
  id: string;
  file: File;
}

export function MergePdfPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [items, setItems] = useState<QueuedPdf[]>([]);
  const [dragging, setDragging] = useState(false);
  const [outputName, setOutputName] = useState('merged-notes');

  const [merging, setMerging] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToolResult | null>(null);

  const addPdfs = async (incoming: FileList | File[]) => {
    setError(null);
    setResult(null);
    const list = Array.from(incoming);
    const added: QueuedPdf[] = [];

    for (const file of list) {
      const check = await readAndPreparePdfFile(file);
      if (!check.valid || !check.file) {
        setError(check.error ?? 'Invalid PDF file.');
        return;
      }
      added.push({
        id: `${check.file.name}-${check.file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file: check.file,
      });
    }

    setItems((prev) => [...prev, ...added]);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await addPdfs(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) {
      await addPdfs(e.dataTransfer.files);
    }
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    setResult(null);
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleMerge = async () => {
    if (items.length < 2 || merging) return;
    setMerging(true);
    setError(null);
    setResult(null);
    setProgress(null);

    try {
      const output = await mergePdfFiles(
        items.map((it) => it.file),
        (current, total) => setProgress({ current, total })
      );
      setResult(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to merge PDF files.');
    } finally {
      setMerging(false);
      setProgress(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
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
            PDF Merger
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Combine multiple PDF files in exact sequence while keeping original text and quality intact.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-700 dark:text-rose-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Runs locally</span>
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors ${
          dragging
            ? 'border-accent bg-accent-soft/50'
            : 'border-border-strong bg-bg-surface hover:border-accent/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf,application/x-pdf"
          multiple
          onChange={handleFileChange}
          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        />
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/12 text-rose-700 dark:text-rose-300">
          <Files className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-text-primary">
          Click to choose PDFs or drag &amp; drop here
        </p>
        <p className="mt-1 text-xs text-text-muted">Select 2 or more PDFs · Up to 50 MB each</p>
      </div>

      {items.length > 0 && (
        <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-text-secondary">
              {items.length} {items.length === 1 ? 'PDF' : 'PDFs'} selected
            </span>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add PDFs</span>
            </button>
          </div>

          <div className="space-y-2">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-page px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-300" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-text-primary">
                      {idx + 1}. {item.file.name}
                    </p>
                    <p className="text-xs text-text-muted">{formatBytes(item.file.size)}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0 || merging}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Move ${item.file.name} up`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1 || merging}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Move ${item.file.name} down`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={merging}
                    onClick={() => {
                      setItems((prev) => prev.filter((x) => x.id !== item.id));
                      setResult(null);
                    }}
                    aria-label={`Remove ${item.file.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-danger hover:bg-danger-soft disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {progress && (
            <p className="text-right text-xs text-text-muted">
              Merging PDF {progress.current} of {progress.total}...
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-border-neutral pt-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label htmlFor="merge-filename" className="mb-1 block text-xs font-medium">
                Output filename
              </label>
              <input
                id="merge-filename"
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="min-h-[40px] w-full max-w-xs rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
                placeholder="merged-notes"
              />
            </div>

            <button
              type="button"
              disabled={items.length < 2 || merging}
              onClick={handleMerge}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {merging && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {merging
                  ? 'Merging...'
                  : items.length < 2
                    ? 'Add at least 2 PDFs'
                    : `Merge ${items.length} PDFs`}
              </span>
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
                Merged PDF ready ({result.pageCount} total pages)
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                Output size: {formatBytes(result.outputSize)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              triggerBlobDownload(result.pdfBytes, outputName.trim() || 'merged-notes')
            }
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Merged PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
