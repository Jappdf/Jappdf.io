import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Download,
  FileImage,
  FileText,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatBytes, readAndPreparePdfFile } from '../../lib/format';
import { triggerFileDownload } from '../../lib/imageTools';
import {
  convertPdfToImages,
  packageImagesAsZip,
  type RenderedPdfImagePage,
} from '../../lib/pdfTools';

export function PdfToImagesPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [scale, setScale] = useState<number>(2);
  const [quality, setQuality] = useState<number>(0.88);

  const [converting, setConverting] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<RenderedPdfImagePage[]>([]);

  const revokePreviews = (list: RenderedPdfImagePage[]) => {
    for (const item of list) {
      URL.revokeObjectURL(item.previewUrl);
    }
  };

  useEffect(() => {
    return () => revokePreviews(images);
  }, [images]);

  const handleFilePick = async (file: File | null) => {
    setError(null);
    revokePreviews(images);
    setImages([]);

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
    revokePreviews(images);
    setImages([]);
    setProgress(null);

    try {
      const rendered = await convertPdfToImages(
        selectedFile,
        { format, scale, quality },
        (current, total) => setProgress({ current, total })
      );
      setImages(rendered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert PDF pages to images.');
    } finally {
      setConverting(false);
      setProgress(null);
    }
  };

  const handleDownloadAllZip = async () => {
    if (images.length === 0 || zipping) return;
    setZipping(true);
    try {
      const zipBytes = await packageImagesAsZip(images);
      const baseName = selectedFile?.name.replace(/\.pdf$/i, '') || 'pdf-pages';
      triggerFileDownload(zipBytes, `${baseName}-images.zip`, 'application/zip');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ZIP archive.');
    } finally {
      setZipping(false);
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
            PDF to Images
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Render PDF pages into high-resolution PNG or JPG images and save individually or as ZIP.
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
            <FileImage className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to select a PDF or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">Export sharp PNG or JPG pages · Up to 50 MB</p>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-page px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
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

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="p2i-format" className="mb-1.5 block text-xs font-semibold">
                Image format
              </label>
              <select
                id="p2i-format"
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value as 'image/png' | 'image/jpeg');
                  setImages([]);
                }}
                className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              >
                <option value="image/png">PNG (Lossless sharp text)</option>
                <option value="image/jpeg">JPG (Smaller file size)</option>
              </select>
            </div>

            <div>
              <label htmlFor="p2i-scale" className="mb-1.5 block text-xs font-semibold">
                Resolution / Clarity
              </label>
              <select
                id="p2i-scale"
                value={scale}
                onChange={(e) => {
                  setScale(Number(e.target.value));
                  setImages([]);
                }}
                className="min-h-[40px] w-full rounded-lg border border-border-neutral bg-bg-page px-3 text-sm focus:border-accent focus:outline-none"
              >
                <option value={1.5}>Standard (1.5×)</option>
                <option value={2}>High Quality (2× HD)</option>
                <option value={3}>Ultra Crisp (3× Print)</option>
              </select>
            </div>

            {format === 'image/jpeg' && (
              <div>
                <label htmlFor="p2i-quality" className="mb-1.5 block text-xs font-semibold">
                  JPG quality ({Math.round(quality * 100)}%)
                </label>
                <input
                  id="p2i-quality"
                  type="range"
                  min={0.6}
                  max={0.95}
                  step={0.05}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-2.5 w-full accent-accent"
                />
              </div>
            )}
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
                Rendering page {progress.current} of {progress.total}...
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
              <span>{converting ? 'Converting pages...' : 'Convert to Images'}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {images.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-accent/30 bg-accent-soft/35 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-text-primary">
                Exported {images.length} {images.length === 1 ? 'image' : 'images'}
              </p>
              <p className="text-xs text-text-secondary">
                Download individual pages or grab all images in a single ZIP archive.
              </p>
            </div>

            {images.length > 1 && (
              <button
                type="button"
                disabled={zipping}
                onClick={handleDownloadAllZip}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
              >
                {zipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{zipping ? 'Creating ZIP...' : 'Download All (ZIP)'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((item) => (
              <div
                key={item.pageNumber}
                className="flex flex-col justify-between rounded-xl border border-border-neutral bg-bg-surface p-3"
              >
                <div className="flex h-44 items-center justify-center overflow-hidden rounded-lg border border-border-neutral bg-white p-2">
                  <img
                    src={item.previewUrl}
                    alt={`Rendered page ${item.pageNumber}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-text-primary">
                      Page {item.pageNumber}
                    </p>
                    <p className="text-[11px] text-text-muted">
                      {formatBytes(item.size)} · {item.width}×{item.height}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerFileDownload(item.bytes, item.filename, item.mimeType)}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-text hover:bg-accent-hover"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
