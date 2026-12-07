import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatBytes, readAndPreparePdfFile } from '../../lib/format';
import {
  convertPdfToWord,
  triggerDocxDownload,
  type PdfToWordResult,
} from '../../lib/wordTools';

export function PdfToWordPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const [outputName, setOutputName] = useState('converted-notes');
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToWordResult | null>(null);

  const handleFilePick = async (file: File | null) => {
    setError(null);
    setResult(null);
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
    setOutputName(check.file.name.replace(/\.pdf$/i, ''));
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

  const handleConvert = async () => {
    if (!selectedFile || converting) return;
    setConverting(true);
    setError(null);
    setResult(null);
    setProgress(null);

    try {
      const output = await convertPdfToWord(selectedFile, (current, total) =>
        setProgress({ current, total })
      );
      setResult(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert PDF to Word.');
    } finally {
      setConverting(false);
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
            PDF to Word
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Extract PDF headings and paragraphs into an editable Word (.docx) document directly in your browser.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-700 dark:text-sky-300">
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
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/12 text-sky-700 dark:text-sky-300">
            <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to select a PDF or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Extracts editable text (plus crisp page images for scanned pages) · Up to 50 MB
          </p>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-page px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-sky-700 dark:text-sky-300" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text-primary">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-text-muted">{formatBytes(selectedFile.size)}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={converting}
              onClick={() => handleFilePick(null)}
              aria-label="Remove PDF"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label htmlFor="p2w-filename" className="mb-1.5 block text-xs font-semibold">
              Output .docx filename
            </label>
            <input
              id="p2w-filename"
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              className="min-h-[40px] w-full max-w-sm rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
            />
          </div>

          {progress && (
            <div className="space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
                <div
                  className="h-full bg-accent transition-all duration-150"
                  style={{
                    width: `${Math.round((progress.current / progress.total) * 100)}%`,
                  }}
                />
              </div>
              <p className="text-right text-xs text-text-muted">
                Processing page {progress.current} of {progress.total}...
              </p>
            </div>
          )}

          <div className="flex justify-end border-t border-border-neutral pt-4">
            <button
              type="button"
              disabled={converting}
              onClick={handleConvert}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
            >
              {converting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{converting ? 'Converting...' : 'Convert to Word (.docx)'}</span>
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
                Word document ready ({result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'})
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                Output: {formatBytes(result.outputSize)} · {result.textPages} editable text{' '}
                {result.textPages === 1 ? 'page' : 'pages'}
                {result.imagePages > 0 ? `, ${result.imagePages} scanned page images` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              triggerDocxDownload(result.docxBytes, outputName.trim() || 'converted-notes')
            }
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download .docx</span>
          </button>
        </div>
      )}
    </div>
  );
}
