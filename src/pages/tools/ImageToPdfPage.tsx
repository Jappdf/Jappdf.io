import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatBytes } from '../../lib/format';
import {
  convertImagesToPdf,
  triggerBlobDownload,
  type ImagePdfPageSize,
  type PdfToolResult,
} from '../../lib/pdfTools';

interface SelectedImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

export function ImageToPdfPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [images, setImages] = useState<SelectedImageItem[]>([]);
  const [dragging, setDragging] = useState(false);

  const [pageSize, setPageSize] = useState<ImagePdfPageSize>('a4');
  const [quality, setQuality] = useState<number>(0.75);
  const [outputName, setOutputName] = useState('jappdf-notes');

  const [processing, setProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToolResult | null>(null);

  const addFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    setError(null);
    setResult(null);

    const validImages: SelectedImageItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) {
        setError(`"${file.name}" is not a supported image file.`);
        continue;
      }
      validImages.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (validImages.length > 0) {
      setImages((prev) => [...prev, ...validImages]);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    setResult(null);
    setImages((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeItem = (id: string) => {
    setResult(null);
    setImages((prev) => {
      const found = prev.find((item) => item.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearAll = () => {
    for (const item of images) URL.revokeObjectURL(item.previewUrl);
    setImages([]);
    setResult(null);
    setError(null);
  };

  const handleConvert = async () => {
    if (images.length === 0 || processing) return;
    setProcessing(true);
    setError(null);
    setResult(null);

    try {
      const output = await convertImagesToPdf(
        images.map((item) => item.file),
        { pageSize, quality },
        (current, total) => setProgressText(`Processing image ${current} of ${total}...`)
      );
      setResult(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert images to PDF.');
    } finally {
      setProcessing(false);
      setProgressText(null);
    }
  };

  const totalInputBytes = images.reduce((sum, item) => sum + item.file.size, 0);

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
            Image to PDF &amp; Compressor
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Combine photos or screenshots into a single compact PDF right in your browser.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Runs locally</span>
        </span>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? 'border-accent bg-accent-soft/50'
            : 'border-border-strong bg-bg-surface hover:border-accent/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="sr-only"
        />
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/20 bg-accent-soft text-accent">
          <ImagePlus className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-text-primary">
          Click to choose images or drag &amp; drop them here
        </p>
        <p className="mt-1 text-xs text-text-muted">
          Supports PNG, JPG, JPEG, and WEBP · Add multiple pages and reorder anytime
        </p>
      </div>

      {/* Selected images list */}
      {images.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-text-primary">
              {images.length} {images.length === 1 ? 'image' : 'images'} selected (
              {formatBytes(totalInputBytes)})
            </p>
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-medium text-danger hover:underline"
            >
              Clear all
            </button>
          </div>

          <ul className="divide-y divide-border-neutral rounded-xl border border-border-neutral">
            {images.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono text-xs text-text-muted">#{idx + 1}</span>
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-11 w-11 shrink-0 rounded-lg border border-border-neutral object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-text-primary">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-text-muted">{formatBytes(item.file.size)}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0 || processing}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Move ${item.file.name} up`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1 || processing}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Move ${item.file.name} down`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral text-danger hover:bg-danger-soft disabled:opacity-35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Conversion options */}
          <div className="grid gap-4 pt-2 sm:grid-cols-3">
            <div>
              <label htmlFor="img-pdf-size" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted">
                Page Size
              </label>
              <select
                id="img-pdf-size"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(e.target.value as ImagePdfPageSize);
                  setResult(null);
                }}
                className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              >
                <option value="a4">A4 (Standard notes)</option>
                <option value="letter">US Letter</option>
                <option value="fit">Fit to each image</option>
              </select>
            </div>

            <div>
              <label htmlFor="img-pdf-quality" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted">
                Compression Quality ({Math.round(quality * 100)}%)
              </label>
              <input
                id="img-pdf-quality"
                type="range"
                min={0.45}
                max={0.95}
                step={0.05}
                value={quality}
                onChange={(e) => {
                  setQuality(Number(e.target.value));
                  setResult(null);
                }}
                className="mt-2 w-full accent-accent"
              />
            </div>

            <div>
              <label htmlFor="img-pdf-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted">
                Output Filename
              </label>
              <input
                id="img-pdf-name"
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="jappdf-notes"
                className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-neutral pt-4">
            <button
              type="button"
              disabled={processing}
              onClick={handleConvert}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-text shadow-subtle transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {processing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{processing ? progressText ?? 'Converting...' : 'Create Compressed PDF'}</span>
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
                PDF ready ({result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'})
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                Images: {formatBytes(result.inputSize)} → PDF: {formatBytes(result.outputSize)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => triggerBlobDownload(result.pdfBytes, outputName || 'jappdf-notes')}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
