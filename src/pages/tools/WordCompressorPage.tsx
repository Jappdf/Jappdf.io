import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileArchive,
  FileText,
  Info,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatBytes } from '../../lib/format';
import {
  compressWordDocx,
  triggerDocxDownload,
  validateDocxFile,
  type WordCompressionResult,
} from '../../lib/wordTools';

type WordPreset = 'light' | 'balanced' | 'maximum';

const PRESET_CARDS: {
  id: WordPreset;
  label: string;
  desc: string;
  quality: number;
  maxImageDim: number;
}[] = [
  {
    id: 'light',
    label: 'High Quality',
    desc: 'Recompresses oversized photos at crisp HD resolution',
    quality: 0.85,
    maxImageDim: 2200,
  },
  {
    id: 'balanced',
    label: 'Balanced',
    desc: 'Recommended · Keeps text lossless while cutting image bloat',
    quality: 0.74,
    maxImageDim: 1600,
  },
  {
    id: 'maximum',
    label: 'Compact',
    desc: 'Smaller size for portal & LMS upload caps',
    quality: 0.58,
    maxImageDim: 1200,
  },
];

export function WordCompressorPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preset, setPreset] = useState<WordPreset>('balanced');

  const [compressing, setCompressing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WordCompressionResult | null>(null);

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
  };

  const handleChange = async (e: ChangeEvent<HTMLInputElement>) => {
    await handleFilePick(e.target.files?.[0] ?? null);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    await handleFilePick(e.dataTransfer.files?.[0] ?? null);
  };

  const handleCompress = async () => {
    if (!selectedFile || compressing) return;
    setCompressing(true);
    setError(null);
    setResult(null);
    setProgress(null);

    const cfg = PRESET_CARDS.find((c) => c.id === preset) ?? PRESET_CARDS[1];

    try {
      const output = await compressWordDocx(
        selectedFile,
        { quality: cfg.quality, maxImageDim: cfg.maxImageDim },
        (current, total) => setProgress({ current, total })
      );
      setResult(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compress Word document.');
    } finally {
      setCompressing(false);
      setProgress(null);
    }
  };

  const isSmaller = Boolean(result && result.outputSize < result.inputSize);
  const savedPct = result
    ? Math.round(((result.inputSize - result.outputSize) / result.inputSize) * 100)
    : 0;
  const downloadFilename = selectedFile
    ? selectedFile.name.replace(/\.docx$/i, '-compressed.docx')
    : 'compressed.docx';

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
            Word Compressor
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Reduce heavy .docx Word assignments by optimizing embedded media and ZIP XML compression locally.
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
            <FileArchive className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to select a Word (.docx) file or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">Keeps 100% of text, tables, and formatting intact · Up to 50 MB</p>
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
                <p className="text-xs text-text-muted">Original size: {formatBytes(selectedFile.size)}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={compressing}
              onClick={() => handleFilePick(null)}
              aria-label="Remove document"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Compression Level
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {PRESET_CARDS.map((card) => {
                const selected = preset === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={compressing}
                    onClick={() => {
                      setPreset(card.id);
                      setResult(null);
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-accent bg-accent-soft/70 text-text-primary'
                        : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
                    }`}
                  >
                    <p className="text-sm font-semibold text-text-primary">{card.label}</p>
                    <p className="mt-1 text-xs leading-relaxed text-text-muted">{card.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {progress && (
            <p className="text-right text-xs text-text-muted">
              Optimizing embedded media ({progress.current} of {progress.total})...
            </p>
          )}

          <div className="flex justify-end border-t border-border-neutral pt-4">
            <button
              type="button"
              disabled={compressing}
              onClick={handleCompress}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
            >
              {compressing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{compressing ? 'Compressing...' : 'Compress Word File'}</span>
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
        <div
          className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${
            isSmaller
              ? 'border-accent/30 bg-accent-soft/50'
              : 'border-warning/30 bg-warning-soft'
          }`}
        >
          <div className="flex items-start gap-3">
            {isSmaller ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            )}
            <div>
              <p className="text-sm font-semibold text-text-primary">
                {isSmaller
                  ? `Reduced by ${savedPct}%`
                  : 'This Word document is already compact'}
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                {isSmaller
                  ? `${formatBytes(result.inputSize)} → ${formatBytes(result.outputSize)} · Optimized ${result.compressedImages} of ${result.totalImages} embedded images`
                  : `Original (${formatBytes(result.inputSize)}) is already compact with lossless ZIP compression.`}
              </p>
            </div>
          </div>

          {isSmaller && (
            <button
              type="button"
              onClick={() => triggerDocxDownload(result.docxBytes, downloadFilename)}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Compressed .docx</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
