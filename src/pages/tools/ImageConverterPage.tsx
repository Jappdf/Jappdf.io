import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatBytes } from '../../lib/format';
import {
  convertSingleImage,
  triggerFileDownload,
  validateImageFile,
  type CompressedImageItemResult,
  type ExportImageMime,
} from '../../lib/imageTools';

const TARGET_FORMATS: { mime: ExportImageMime; label: string; note: string }[] = [
  { mime: 'image/jpeg', label: 'JPG', note: 'Universal & lightweight for notes and uploads' },
  { mime: 'image/png', label: 'PNG', note: 'Lossless crisp edges and screenshots' },
  { mime: 'image/webp', label: 'WEBP', note: 'Modern high-efficiency web format' },
];

export function ImageConverterPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);

  const [targetMime, setTargetMime] = useState<ExportImageMime>('image/jpeg');
  const [quality, setQuality] = useState(0.88);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<CompressedImageItemResult[]>([]);

  const addFiles = (incoming: FileList | File[]) => {
    setError(null);
    setResults([]);
    const list = Array.from(incoming);
    const valid: File[] = [];

    for (const file of list) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setError(check.error ?? 'Unsupported image file.');
        return;
      }
      valid.push(file);
    }

    setFiles((prev) => [...prev, ...valid]);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  };

  const handleConvertAll = async () => {
    if (files.length === 0 || converting) return;
    setConverting(true);
    setError(null);
    setResults([]);

    try {
      const converted: CompressedImageItemResult[] = [];
      for (const file of files) {
        converted.push(await convertSingleImage(file, targetMime, quality));
      }
      setResults(converted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert images.');
    } finally {
      setConverting(false);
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
            Image Converter
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Convert single or multiple images between PNG, JPG, and WEBP locally in your browser.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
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
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors ${
          dragging
            ? 'border-accent bg-accent-soft/50'
            : 'border-border-strong bg-bg-surface hover:border-accent/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/bmp"
          multiple
          onChange={handleChange}
          className="sr-only"
        />
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">
          <RefreshCw className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-text-primary">
          Click to choose images or drag &amp; drop here
        </p>
        <p className="mt-1 text-xs text-text-muted">Supports PNG, JPG, WEBP, and BMP</p>
      </div>

      {files.length > 0 && (
        <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Target Format
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {TARGET_FORMATS.map((fmt) => {
                const selected = targetMime === fmt.mime;
                return (
                  <button
                    key={fmt.mime}
                    type="button"
                    onClick={() => {
                      setTargetMime(fmt.mime);
                      setResults([]);
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-accent bg-accent-soft/70 text-text-primary'
                        : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
                    }`}
                  >
                    <p className="text-sm font-semibold text-text-primary">{fmt.label}</p>
                    <p className="mt-0.5 text-xs text-text-muted">{fmt.note}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {targetMime !== 'image/png' && (
            <div>
              <div className="mb-1 flex justify-between text-xs font-medium">
                <span className="text-text-secondary">Output quality</span>
                <span className="font-mono text-text-primary">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.05}
                value={quality}
                onChange={(e) => {
                  setQuality(Number(e.target.value));
                  setResults([]);
                }}
                className="w-full accent-accent"
              />
            </div>
          )}

          <div className="space-y-2 border-t border-border-neutral pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-secondary">
                {files.length} {files.length === 1 ? 'image' : 'images'} queued
              </span>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add more</span>
              </button>
            </div>

            <div className="space-y-2">
              {files.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-neutral bg-bg-page px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-text-primary">{file.name}</p>
                    <p className="text-xs text-text-muted">{formatBytes(file.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFiles((prev) => prev.filter((_, i) => i !== idx));
                      setResults([]);
                    }}
                    aria-label={`Remove ${file.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end border-t border-border-neutral pt-4">
            <button
              type="button"
              disabled={converting}
              onClick={handleConvertAll}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
            >
              {converting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{converting ? 'Converting...' : `Convert ${files.length} Images`}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {results.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-accent/30 bg-accent-soft/35 p-5">
          <p className="text-sm font-semibold text-text-primary">Converted Images</p>
          <div className="space-y-2.5">
            {results.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-border-neutral bg-bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary">
                    {item.outputName}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {formatBytes(item.outputSize)} · {item.width}×{item.height}px
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => triggerFileDownload(item.bytes, item.outputName, item.mimeType)}
                  className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-text hover:bg-accent-hover"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
