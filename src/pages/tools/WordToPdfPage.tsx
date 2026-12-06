import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  FileType,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatBytes } from '../../lib/format';
import { triggerBlobDownload, type PdfToolResult } from '../../lib/pdfTools';
import { convertWordToPdf, validateDocxFile } from '../../lib/wordTools';

export function WordToPdfPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [outputName, setOutputName] = useState('document');
  const [converting, setConverting] = useState(false);
  const [stageText, setStageText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(PdfToolResult & { previewText: string }) | null>(null);

  const handleFilePick = async (file: File | null) => {
    setError(null);
    setResult(null);
    if (!file) {
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    const check = await validateDocxFile(file);
    if (!check.valid) {
      setError(check.error ?? 'Invalid Word (.docx) file.');
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
    setOutputName(file.name.replace(/\.docx$/i, ''));
  };

  const handleChange = async (e: ChangeEvent<HTMLInputElement>) => {
    await handleFilePick(e.target.files?.[0] ?? null);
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
    setStageText('Starting conversion...');

    try {
      const output = await convertWordToPdf(selectedFile, { pageSize }, (stage) =>
        setStageText(stage)
      );
      setResult(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert Word document to PDF.');
    } finally {
      setConverting(false);
      setStageText(null);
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
            Word to PDF
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Convert Microsoft Word (.docx) notes, reports, and assignments into crisp vector PDFs locally.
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
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-11 text-center transition-colors ${
            dragging
              ? 'border-accent bg-accent-soft/50'
              : 'border-border-strong bg-bg-surface hover:border-accent/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleChange}
            className="sr-only"
          />
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/12 text-sky-700 dark:text-sky-300">
            <FileType className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to choose a Word (.docx) file or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">Preserves headings, lists, tables, and images · Up to 50 MB</p>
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
              aria-label="Remove document"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="w2p-pagesize" className="mb-1.5 block text-xs font-semibold">
                Page Size
              </label>
              <select
                id="w2p-pagesize"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(e.target.value as 'a4' | 'letter');
                  setResult(null);
                }}
                className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              >
                <option value="a4">A4 Document</option>
                <option value="letter">US Letter</option>
              </select>
            </div>

            <div>
              <label htmlFor="w2p-filename" className="mb-1.5 block text-xs font-semibold">
                Output PDF name
              </label>
              <input
                id="w2p-filename"
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {stageText && (
            <p className="text-right text-xs text-text-muted">{stageText}</p>
          )}

          <div className="flex justify-end border-t border-border-neutral pt-4">
            <button
              type="button"
              disabled={converting}
              onClick={handleConvert}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
            >
              {converting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{converting ? 'Converting...' : 'Convert to PDF'}</span>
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
        <div className="space-y-4 rounded-2xl border border-accent/30 bg-accent-soft/50 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Vector PDF ready ({result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'})
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {formatBytes(result.inputSize)} → {formatBytes(result.outputSize)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(result.pdfBytes, outputName.trim() || 'document')
              }
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
          </div>

          {result.previewText && (
            <div className="rounded-xl border border-border-neutral bg-bg-surface p-3.5 text-xs leading-relaxed text-text-secondary whitespace-pre-line">
              {result.previewText}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
