import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Info,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatBytes, readAndPreparePdfFile } from '../../lib/format';
import {
  compressPdfFile,
  triggerBlobDownload,
  type CompressionPreset,
  type PdfToolResult,
} from '../../lib/pdfTools';

const PRESET_CARDS: { id: CompressionPreset; label: string; desc: string }[] = [
  { id: 'light', label: 'High Quality', desc: 'Keeps vector text sharp & print-grade image clarity' },
  { id: 'balanced', label: 'Balanced', desc: 'Recommended · Sharp text & clear diagrams with smaller size' },
  { id: 'maximum', label: 'Compact', desc: 'Maximum safe reduction while keeping notes readable' },
];

export function PdfCompressorPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preset, setPreset] = useState<CompressionPreset>('balanced');

  const [compressing, setCompressing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToolResult | null>(null);

  const handleFilePick = async (file: File | null) => {
    setError(null);
    setResult(null);
    if (!file) {
      setSelectedFile(null);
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

  const handleCompress = async () => {
    if (!selectedFile || compressing) return;
    setCompressing(true);
    setError(null);
    setResult(null);
    setProgress(null);

    try {
      const output = await compressPdfFile(selectedFile, preset, (current, total) => {
        setProgress({ current, total });
      });
      setResult(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compress PDF.');
    } finally {
      setCompressing(false);
      setProgress(null);
    }
  };

  const savedPercent = result
    ? Math.round(((result.inputSize - result.outputSize) / result.inputSize) * 100)
    : 0;
  const isSmaller = Boolean(result && result.outputSize < result.inputSize);

  const downloadFilename = selectedFile
    ? selectedFile.name.replace(/\.pdf$/i, '-compressed.pdf')
    : 'compressed.pdf';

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
            PDF Compress
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Shrink heavy PDFs locally on your device while keeping vector text, links, and diagrams sharp.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-ice-soft px-3 py-1 text-xs font-medium text-ice-text">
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
          className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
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
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-ice-text/20 bg-ice-soft text-ice-text">
            <FileDown className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to select a PDF or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Preserves sharp vector text · Best savings on image-heavy &amp; scanned PDFs · Up to 50 MB
          </p>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-page px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text-primary">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-text-muted">Original size: {formatBytes(selectedFile.size)}</p>
              </div>
            </div>

            {!compressing && (
              <button
                type="button"
                onClick={() => handleFilePick(null)}
                aria-label="Remove PDF"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            )}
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
                Optimizing PDF ({progress.current} of {progress.total})...
              </p>
            </div>
          )}

          <div className="flex justify-end border-t border-border-neutral pt-4">
            <button
              type="button"
              disabled={compressing}
              onClick={handleCompress}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-text shadow-subtle transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {compressing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{compressing ? 'Compressing...' : 'Compress PDF'}</span>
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
                  ? `Reduced by ${savedPercent}% (${result.pageCount} pages)`
                  : 'This PDF is already optimized'}
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                {isSmaller
                  ? `${formatBytes(result.inputSize)} → ${formatBytes(result.outputSize)}${
                      result.preservedVectors
                        ? (result.recompressedImages ?? 0) > 0
                          ? ` · Vector text kept sharp · ${result.recompressedImages} ${
                              result.recompressedImages === 1 ? 'image' : 'images'
                            } optimized`
                          : ' · Lossless stream optimization (full quality preserved)'
                        : ' · High-DPI scanned page optimization'
                    }`
                  : `Original (${formatBytes(result.inputSize)}) is already compact — kept untouched so crisp text and image quality are never degraded.`}
              </p>
            </div>
          </div>

          {isSmaller && (
            <button
              type="button"
              onClick={() => triggerBlobDownload(result.pdfBytes, downloadFilename)}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Compressed PDF</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
