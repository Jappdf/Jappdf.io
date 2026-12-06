import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  FlipHorizontal,
  FlipVertical,
  Loader2,
  Paintbrush,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatBytes } from '../../lib/format';
import {
  exportEditedPhoto,
  loadImageElement,
  renderPhotoEditsToCanvas,
  triggerFileDownload,
  validateImageFile,
  type ExportImageMime,
  type PhotoEditSettings,
  type PhotoScanFilter,
} from '../../lib/imageTools';

const DEFAULT_EDITS: PhotoEditSettings = {
  rotationDeg: 0,
  flipH: false,
  flipV: false,
  brightness: 100,
  contrast: 100,
  scanFilter: 'none',
  cropMarginPct: 0,
  cropTopPct: 0,
  cropBottomPct: 0,
  cropLeftPct: 0,
  cropRightPct: 0,
};

const FILTER_OPTIONS: { id: PhotoScanFilter; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'document', label: 'Clear Document Scan' },
];

export function PhotoEditorPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [edits, setEdits] = useState<PhotoEditSettings>(DEFAULT_EDITS);
  const [outputMime, setOutputMime] = useState<ExportImageMime>('image/jpeg');
  const [quality, setQuality] = useState(0.88);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportedInfo, setExportedInfo] = useState<{
    filename: string;
    size: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    if (!selectedFile || !previewCanvasRef.current) return;
    let cancelled = false;
    let revoke: (() => void) | null = null;

    loadImageElement(selectedFile)
      .then(({ img, cleanup }) => {
        revoke = cleanup;
        if (cancelled || !previewCanvasRef.current) return;
        try {
          const out = renderPhotoEditsToCanvas(img, previewCanvasRef.current, edits, 920);
          setDimensions(out);
        } catch {
          // Ignore preview draw failure in environments without 2D canvas
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to preview photo.');
        }
      });

    return () => {
      cancelled = true;
      revoke?.();
    };
  }, [selectedFile, edits]);

  const handleFilePick = (file: File | null) => {
    setError(null);
    setExportedInfo(null);
    if (!file) {
      setSelectedFile(null);
      setDimensions(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    const check = validateImageFile(file);
    if (!check.valid) {
      setError(check.error ?? 'Unsupported image file.');
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setEdits(DEFAULT_EDITS);
    setSelectedFile(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFilePick(e.target.files?.[0] ?? null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    handleFilePick(e.dataTransfer.files?.[0] ?? null);
  };

  const rotateBy = (delta: number) => {
    setExportedInfo(null);
    setEdits((prev) => ({
      ...prev,
      rotationDeg: (((prev.rotationDeg + delta) % 360 + 360) % 360) as 0 | 90 | 180 | 270,
    }));
  };

  const handleExport = async () => {
    if (!selectedFile || exporting) return;
    setExporting(true);
    setError(null);

    try {
      const result = await exportEditedPhoto(selectedFile, edits, outputMime, quality);
      triggerFileDownload(result.bytes, result.filename, outputMime);
      setExportedInfo({
        filename: result.filename,
        size: result.bytes.byteLength,
        width: result.width,
        height: result.height,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export edited photo.');
    } finally {
      setExporting(false);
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
            Images Editor
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Crop edges, rotate sideways captures, adjust tone, and enhance whiteboard or notebook photos.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
            dragging
              ? 'border-accent bg-accent-soft/50'
              : 'border-border-strong bg-bg-surface hover:border-accent/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/bmp"
            onChange={handleFileChange}
            className="sr-only"
          />
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">
            <Paintbrush className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            Click to select a photo or drag &amp; drop here
          </p>
          <p className="mt-1 text-xs text-text-muted">PNG, JPG, WEBP, or BMP · Up to 25 MB</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Canvas Preview */}
          <div className="space-y-3 rounded-2xl border border-border-neutral bg-bg-surface p-4 shadow-subtle lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-border-neutral pb-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text-primary">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-text-muted">
                  Original: {formatBytes(selectedFile.size)}
                  {dimensions ? ` · Preview: ${dimensions.width}×${dimensions.height}px` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleFilePick(null)}
                aria-label="Remove image"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-h-[280px] items-center justify-center overflow-hidden rounded-xl border border-border-neutral bg-bg-subtle/60 p-3">
              <canvas
                ref={previewCanvasRef}
                aria-label="Photo editor preview"
                className="max-h-[420px] max-w-full rounded-md object-contain shadow-subtle"
              />
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle lg:col-span-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Adjustments
              </p>
              <button
                type="button"
                onClick={() => {
                  setEdits(DEFAULT_EDITS);
                  setExportedInfo(null);
                }}
                className="text-xs font-medium text-accent hover:underline"
              >
                Reset all
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-text-secondary">Rotate &amp; Flip</p>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => rotateBy(-90)}
                  className="flex min-h-[38px] items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
                  title="Rotate left 90°"
                  aria-label="Rotate left 90 degrees"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => rotateBy(90)}
                  className="flex min-h-[38px] items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
                  title="Rotate right 90°"
                  aria-label="Rotate right 90 degrees"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEdits((p) => ({ ...p, flipH: !p.flipH }))}
                  className={`flex min-h-[38px] items-center justify-center rounded-lg border transition-colors ${
                    edits.flipH
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
                  }`}
                  title="Flip horizontal"
                  aria-label="Flip horizontal"
                >
                  <FlipHorizontal className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEdits((p) => ({ ...p, flipV: !p.flipV }))}
                  className={`flex min-h-[38px] items-center justify-center rounded-lg border transition-colors ${
                    edits.flipV
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
                  }`}
                  title="Flip vertical"
                  aria-label="Flip vertical"
                >
                  <FlipVertical className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-text-secondary">Document &amp; Color Filter</p>
              <div className="grid grid-cols-3 gap-1.5">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEdits((p) => ({ ...p, scanFilter: opt.id }))}
                    className={`min-h-[36px] rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                      edits.scanFilter === opt.id
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-text-secondary">Trim outer margins</span>
                  <span className="font-mono text-text-primary">{edits.cropMarginPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={edits.cropMarginPct}
                  onChange={(e) =>
                    setEdits((p) => ({ ...p, cropMarginPct: Number(e.target.value) }))
                  }
                  className="w-full accent-accent"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-text-secondary">Brightness</span>
                  <span className="font-mono text-text-primary">{edits.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={150}
                  step={5}
                  value={edits.brightness}
                  onChange={(e) =>
                    setEdits((p) => ({ ...p, brightness: Number(e.target.value) }))
                  }
                  className="w-full accent-accent"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-text-secondary">Contrast</span>
                  <span className="font-mono text-text-primary">{edits.contrast}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={160}
                  step={5}
                  value={edits.contrast}
                  onChange={(e) =>
                    setEdits((p) => ({ ...p, contrast: Number(e.target.value) }))
                  }
                  className="w-full accent-accent"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-border-neutral pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="editor-format" className="mb-1 block text-xs font-medium">
                    Export format
                  </label>
                  <select
                    id="editor-format"
                    value={outputMime}
                    onChange={(e) => setOutputMime(e.target.value as ExportImageMime)}
                    className="min-h-[38px] w-full rounded-lg border border-border-neutral bg-bg-page px-2.5 text-xs focus:border-accent focus:outline-none"
                  >
                    <option value="image/jpeg">JPG</option>
                    <option value="image/png">PNG</option>
                    <option value="image/webp">WEBP</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="editor-quality" className="mb-1 block text-xs font-medium">
                    Quality ({Math.round(quality * 100)}%)
                  </label>
                  <input
                    id="editor-quality"
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.05}
                    disabled={outputMime === 'image/png'}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="mt-2 w-full accent-accent disabled:opacity-40"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={exporting}
                onClick={handleExport}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover disabled:opacity-60"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{exporting ? 'Exporting...' : 'Export & Download'}</span>
              </button>

              {exportedInfo && (
                <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent">
                  Saved {exportedInfo.filename} ({formatBytes(exportedInfo.size)},{' '}
                  {exportedInfo.width}×{exportedInfo.height}px)
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
