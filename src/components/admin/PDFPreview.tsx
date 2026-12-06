import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileWarning, Loader2 } from 'lucide-react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { ensurePdfWorkerConfigured } from '../../lib/pdfWorker';

interface PDFPreviewProps {
  file?: File | null;
  url?: string | null;
  title?: string;
}

export function PDFPreview({ file, url, title }: PDFPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    const load = async () => {
      if (!file && !url) {
        setPdfDoc(null);
        setNumPages(0);
        setPageNumber(1);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      setPageNumber(1);

      try {
        const pdfjs = ensurePdfWorkerConfigured();
        loadingTask = file
          ? pdfjs.getDocument({ data: await file.arrayBuffer() })
          : pdfjs.getDocument({ url: url!, disableRange: false, disableStream: false });

        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          await loadedDoc.cleanup();
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to preview PDF document.');
          setPdfDoc(null);
          setNumPages(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
      loadedDoc?.cleanup().catch(() => undefined);
      loadingTask?.destroy().catch(() => undefined);
    };
  }, [file, url]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    const renderPage = async () => {
      if (!pdfDoc || !canvasRef.current) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = Math.min(680, canvasRef.current.parentElement?.clientWidth || 600);
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: context, viewport, canvas });
        await renderTask.promise;
      } catch (err) {
        if (!cancelled && err instanceof Error && err.name !== 'RenderingCancelledException') {
          setError('Failed to render preview page.');
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber]);

  if (!file && !url) return null;

  return (
    <div className="rounded-xl border border-border-neutral bg-bg-subtle/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-text-primary">
          {title || file?.name || 'PDF Preview'}
        </p>
        {numPages > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
              aria-label="Previous preview page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs font-medium text-text-secondary">
              Page {pageNumber} of {numPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= numPages}
              onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
              aria-label="Next preview page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-surface text-sm text-text-secondary">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
          <span>Loading preview...</span>
        </div>
      ) : error ? (
        <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg border border-danger/30 bg-danger-soft p-4 text-center text-sm text-danger">
          <FileWarning className="h-5 w-5" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="flex justify-center overflow-x-auto rounded-lg border border-border-neutral bg-bg-surface p-3">
          <canvas ref={canvasRef} className="block max-w-full rounded shadow-subtle" />
        </div>
      )}
    </div>
  );
}
