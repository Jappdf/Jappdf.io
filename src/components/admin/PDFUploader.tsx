import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { FileCheck2, FileText, FolderOpen, Loader2, Upload, X } from 'lucide-react';
import { formatBytes, MAX_PDF_SIZE_BYTES, readAndPreparePdfFile } from '../../lib/format';

interface PDFUploaderProps {
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
  progress?: number | null;
  label?: string;
}

export function PDFUploader({
  selectedFile,
  onFileSelect,
  disabled = false,
  progress = null,
  label = 'PDF Document',
}: PDFUploaderProps) {
  const primaryInputId = useId();
  const fallbackInputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const resetInputs = () => {
    if (inputRef.current) inputRef.current.value = '';
    if (fallbackInputRef.current) fallbackInputRef.current.value = '';
  };

  const processFile = async (file: File | null) => {
    setValidationError(null);
    if (!file) {
      onFileSelect(null);
      return;
    }

    setPreparing(true);
    try {
      const result = await readAndPreparePdfFile(file);
      if (!result.valid || !result.file) {
        setValidationError(result.error ?? 'Invalid PDF file.');
        onFileSelect(null);
        resetInputs();
        return;
      }
      onFileSelect(result.file);
    } finally {
      setPreparing(false);
    }
  };

  const handleInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0] ?? null;
    await processFile(file);
    input.value = '';
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || preparing) return;
    const file = e.dataTransfer.files?.[0] ?? null;
    await processFile(file);
  };

  const handleClear = () => {
    setValidationError(null);
    onFileSelect(null);
    resetInputs();
  };

  const isBusy = disabled || preparing;

  return (
    <div className="space-y-2.5">
      <label htmlFor={primaryInputId} className="block text-sm font-medium text-text-primary">
        {label}
      </label>

      {!selectedFile ? (
        <div className="space-y-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isBusy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              dragging
                ? 'border-accent bg-accent-soft/50'
                : 'border-border-strong bg-bg-page hover:border-accent/60'
            } ${isBusy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
          >
            {/* Full-surface transparent input ensures direct native tap handling on iOS/Android */}
            <input
              id={primaryInputId}
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf,application/x-pdf"
              onChange={handleInputChange}
              disabled={isBusy}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-bg-surface text-accent shadow-subtle">
              {preparing ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-medium text-text-primary">
              {preparing
                ? 'Reading PDF from your device...'
                : 'Tap or click to select a PDF (or drag and drop)'}
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Valid .pdf documents only, up to {formatBytes(MAX_PDF_SIZE_BYTES)}
            </p>
          </div>

          <div className="flex justify-center">
            <label
              htmlFor={fallbackInputId}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-3.5 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-border-strong hover:bg-bg-subtle hover:text-text-primary ${
                isBusy ? 'pointer-events-none opacity-50' : 'cursor-pointer'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>PDF greyed out on phone? Browse all files</span>
              <input
                id={fallbackInputId}
                ref={fallbackInputRef}
                type="file"
                onChange={handleInputChange}
                disabled={isBusy}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-accent/35 bg-accent-soft/40 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg-surface text-accent shadow-subtle">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text-primary">
                {selectedFile.name || 'document.pdf'}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-text-secondary">
                <FileText className="h-3 w-3" aria-hidden="true" />
                <span>{formatBytes(selectedFile.size)}</span>
              </p>
            </div>
          </div>

          {!isBusy && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Remove selected PDF"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-surface hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {progress !== null && progress > 0 && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
            <div
              className="h-full bg-accent transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
          <p className="text-right text-xs text-text-muted">Uploading &amp; verifying ({progress}%)</p>
        </div>
      )}

      {validationError && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
          {validationError}
        </p>
      )}
    </div>
  );
}
