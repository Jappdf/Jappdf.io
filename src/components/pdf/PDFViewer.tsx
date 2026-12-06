import { useCallback, useEffect, useRef, useState } from 'react';
import {
  TextLayer,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
} from 'pdfjs-dist';
import 'pdfjs-dist/web/pdf_viewer.css';
import { ensurePdfWorkerConfigured } from '../../lib/pdfWorker';
import type { FitMode } from './PDFToolbar';

export interface SearchMatch {
  pageNumber: number;
  matchIndexOnPage: number;
}

interface PDFViewerProps {
  signedUrl: string;
  zoomScale: number;
  fitMode: FitMode;
  onFitScaleComputed: (scale: number) => void;
  onDocumentLoaded: (numPages: number, isScanned: boolean) => void;
  onCurrentPageChange: (page: number) => void;
  scrollToPageRequest: { page: number; seq: number } | null;
  searchQuery: string;
  activeMatchGlobalIndex: number;
  onSearchMatchesUpdated: (matches: SearchMatch[], searching: boolean) => void;
  onLoadError: (err: unknown) => void;
}

interface PageDimensions {
  width: number;
  height: number;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  baseDimensions: PageDimensions;
  isVisible: boolean;
  searchQuery: string;
  activeMatchIndexOnPage: number | null;
  registerPageElement: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  scale,
  baseDimensions,
  isVisible,
  searchQuery,
  activeMatchIndexOnPage,
  registerPageElement,
}: PdfPageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const textDivsRef = useRef<HTMLElement[]>([]);
  const [renderedKey, setRenderedKey] = useState<string | null>(null);

  const displayWidth = Math.floor(baseDimensions.width * scale);
  const displayHeight = Math.floor(baseDimensions.height * scale);

  // Apply search highlights on rendered text layer spans
  const applyHighlights = useCallback(() => {
    const query = searchQuery.trim().toLowerCase();
    const divs = textDivsRef.current;
    if (!divs.length) return;

    let matchCounter = 0;
    for (const div of divs) {
      const originalText = div.dataset.rawText ?? div.textContent ?? '';
      if (!div.dataset.rawText) {
        div.dataset.rawText = originalText;
      }

      if (!query) {
        if (div.innerHTML !== originalText && div.querySelector('mark')) {
          div.textContent = originalText;
        }
        continue;
      }

      const lower = originalText.toLowerCase();
      if (!lower.includes(query)) {
        if (div.querySelector('mark')) {
          div.textContent = originalText;
        }
        continue;
      }

      const frag = document.createDocumentFragment();
      let cursor = 0;
      let idx = lower.indexOf(query, cursor);
      while (idx !== -1) {
        if (idx > cursor) {
          frag.appendChild(document.createTextNode(originalText.slice(cursor, idx)));
        }
        const mark = document.createElement('mark');
        const isCurrent = activeMatchIndexOnPage === matchCounter;
        mark.textContent = originalText.slice(idx, idx + query.length);
        mark.className = isCurrent
          ? 'rounded-xs bg-amber-400/55 text-transparent ring-1 ring-amber-600/80'
          : 'rounded-xs bg-yellow-300/45 text-transparent';
        if (isCurrent) {
          mark.dataset.activeSearchMatch = 'true';
        }
        frag.appendChild(mark);
        matchCounter += 1;
        cursor = idx + query.length;
        idx = lower.indexOf(query, cursor);
      }
      if (cursor < originalText.length) {
        frag.appendChild(document.createTextNode(originalText.slice(cursor)));
      }
      div.textContent = '';
      div.appendChild(frag);
    }
  }, [searchQuery, activeMatchIndexOnPage]);

  useEffect(() => {
    applyHighlights();
  }, [applyHighlights, renderedKey]);

  useEffect(() => {
    if (!isVisible) {
      // Clean up distant pages to keep memory bounded for large PDFs
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      if (textLayerRef.current) {
        textLayerRef.current.innerHTML = '';
      }
      textDivsRef.current = [];
      setRenderedKey(null);
      return;
    }

    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let textLayerInstance: TextLayer | null = null;

    const render = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current || !textLayerRef.current) return;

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
        if (cancelled || !textLayerRef.current) return;

        // Render selectable text layer with pdfjs-dist v6 CSS scale variables
        const textLayerEl = textLayerRef.current;
        textLayerEl.innerHTML = '';
        textLayerEl.style.setProperty('--scale-factor', String(scale));
        textLayerEl.style.setProperty('--total-scale-factor', String(scale));
        textLayerEl.style.setProperty('--user-unit', '1');
        textLayerEl.style.setProperty('--scale-round-x', '1px');
        textLayerEl.style.setProperty('--scale-round-y', '1px');

        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayerInstance = new TextLayer({
          textContentSource: textContent,
          container: textLayerEl,
          viewport,
        });
        await textLayerInstance.render();
        if (cancelled) return;

        textDivsRef.current = textLayerInstance.textDivs;
        setRenderedKey(`${pageNumber}-${scale}`);
      } catch (err) {
        if (!cancelled && err instanceof Error && err.name !== 'RenderingCancelledException') {
          console.error(`Error rendering PDF page ${pageNumber}:`, err);
        }
      }
    };

    render();

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayerInstance?.cancel();
    };
  }, [pdfDoc, pageNumber, scale, isVisible]);

  return (
    <div
      ref={(el) => {
        containerRef.current = el;
        registerPageElement(pageNumber, el);
      }}
      data-page-number={pageNumber}
      style={{ width: displayWidth, height: displayHeight }}
      className="relative mx-auto shrink-0 overflow-hidden rounded-sm border border-border-neutral bg-white shadow-elevated"
    >
      <canvas ref={canvasRef} className="block" />
      <div ref={textLayerRef} className="textLayer" />
      {!isVisible && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg-subtle/40 text-xs text-text-muted">
          Page {pageNumber}
        </div>
      )}
    </div>
  );
}

export function PDFViewer({
  signedUrl,
  zoomScale,
  fitMode,
  onFitScaleComputed,
  onDocumentLoaded,
  onCurrentPageChange,
  scrollToPageRequest,
  searchQuery,
  activeMatchGlobalIndex,
  onSearchMatchesUpdated,
  onLoadError,
}: PDFViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageDimensions, setPageDimensions] = useState<PageDimensions[]>([]);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1, 2, 3]));
  const [matches, setMatches] = useState<SearchMatch[]>([]);

  const registerPageElement = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) {
      pageElementsRef.current.set(pageNumber, el);
    } else {
      pageElementsRef.current.delete(pageNumber);
    }
  }, []);

  // Load PDF document from signed URL (range requests enabled for large PDFs)
  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    const loadDocument = async () => {
      try {
        const pdfjs = ensurePdfWorkerConfigured();
        loadingTask = pdfjs.getDocument({
          url: signedUrl,
          disableRange: false,
          disableStream: false,
          rangeChunkSize: 65536,
        });

        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          await loadedDoc.cleanup();
          await loadingTask.destroy();
          return;
        }

        const total = loadedDoc.numPages;
        const firstPage = await loadedDoc.getPage(1);
        const firstViewport = firstPage.getViewport({ scale: 1 });

        // Sample first up to 5 pages to detect whether document contains selectable text
        let totalTextChars = 0;
        const sampleLimit = Math.min(total, 5);
        for (let p = 1; p <= sampleLimit; p += 1) {
          const page = p === 1 ? firstPage : await loadedDoc.getPage(p);
          const content = await page.getTextContent();
          for (const item of content.items) {
            if ('str' in item) {
              totalTextChars += item.str.trim().length;
            }
          }
          if (totalTextChars > 0) break;
        }

        // Precompute page dimensions
        const dims: PageDimensions[] = [];
        for (let p = 1; p <= Math.min(total, 60); p += 1) {
          const pg = p === 1 ? firstPage : await loadedDoc.getPage(p);
          const vp = pg.getViewport({ scale: 1 });
          dims.push({ width: vp.width, height: vp.height });
        }
        while (dims.length < total) {
          dims.push({ width: firstViewport.width, height: firstViewport.height });
        }

        if (cancelled) {
          await loadedDoc.cleanup();
          await loadingTask.destroy();
          return;
        }

        setPageDimensions(dims);
        setPdfDoc(loadedDoc);
        setVisiblePages(new Set([1, 2, 3].filter((p) => p <= total)));
        onDocumentLoaded(total, totalTextChars === 0);
      } catch (err) {
        if (!cancelled) {
          onLoadError(err);
        }
      }
    };

    loadDocument();

    return () => {
      cancelled = true;
      loadedDoc?.cleanup().catch(() => undefined);
      loadingTask?.destroy().catch(() => undefined);
    };
  }, [signedUrl]);

  // Compute Fit Width / Fit Page scale cleanly when container resizes or fitMode changes
  useEffect(() => {
    if (!pageDimensions[0] || fitMode === 'custom') return;

    const updateFitScale = () => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const availableWidth = Math.max(260, container.clientWidth - 32);
      const availableHeight = Math.max(320, container.clientHeight - 32);
      const first = pageDimensions[0];

      if (fitMode === 'width') {
        const nextScale = Math.min(2.5, Math.max(0.4, availableWidth / first.width));
        onFitScaleComputed(Number(nextScale.toFixed(2)));
      } else if (fitMode === 'page') {
        const widthScale = availableWidth / first.width;
        const heightScale = availableHeight / first.height;
        const nextScale = Math.min(2.5, Math.max(0.4, Math.min(widthScale, heightScale)));
        onFitScaleComputed(Number(nextScale.toFixed(2)));
      }
    };

    updateFitScale();
    window.addEventListener('resize', updateFitScale);
    return () => window.removeEventListener('resize', updateFitScale);
  }, [fitMode, pageDimensions, onFitScaleComputed]);

  // Lazy rendering & current page tracking via IntersectionObserver
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root || pageDimensions.length === 0) return;

    const ratios = new Map<number, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pageAttr = entry.target.getAttribute('data-page-number');
          const p = pageAttr ? Number.parseInt(pageAttr, 10) : 0;
          if (!p) continue;
          ratios.set(p, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        let bestPage = 1;
        let bestRatio = -1;
        const nextVisible = new Set<number>();

        for (const [p, ratio] of ratios.entries()) {
          if (ratio > 0) {
            for (let b = p - 2; b <= p + 2; b += 1) {
              if (b >= 1 && b <= pageDimensions.length) {
                nextVisible.add(b);
              }
            }
          }
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = p;
          }
        }

        if (nextVisible.size > 0) {
          setVisiblePages(nextVisible);
        }
        if (bestRatio > 0) {
          onCurrentPageChange(bestPage);
        }
      },
      {
        root,
        rootMargin: '250px 0px',
        threshold: [0, 0.25, 0.5, 0.75],
      }
    );

    for (const el of pageElementsRef.current.values()) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [pageDimensions, zoomScale, onCurrentPageChange]);

  // Programmatic page jump
  useEffect(() => {
    if (!scrollToPageRequest) return;
    const el = pageElementsRef.current.get(scrollToPageRequest.page);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [scrollToPageRequest]);

  // Search inside current PDF text content
  useEffect(() => {
    let cancelled = false;
    const q = searchQuery.trim().toLowerCase();

    if (!pdfDoc || !q) {
      setMatches([]);
      onSearchMatchesUpdated([], false);
      return;
    }

    const searchAllPages = async () => {
      onSearchMatchesUpdated([], true);
      const found: SearchMatch[] = [];

      for (let p = 1; p <= pdfDoc.numPages; p += 1) {
        if (cancelled) return;
        const page = await pdfDoc.getPage(p);
        const textContent = await page.getTextContent();
        let pageMatchIndex = 0;

        for (const item of textContent.items) {
          if (!('str' in item) || !item.str) continue;
          const lower = item.str.toLowerCase();
          let pos = lower.indexOf(q);
          while (pos !== -1) {
            found.push({ pageNumber: p, matchIndexOnPage: pageMatchIndex });
            pageMatchIndex += 1;
            pos = lower.indexOf(q, pos + q.length);
          }
        }
      }

      if (!cancelled) {
        setMatches(found);
        onSearchMatchesUpdated(found, false);
      }
    };

    searchAllPages().catch(() => {
      if (!cancelled) {
        onSearchMatchesUpdated([], false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, searchQuery, onSearchMatchesUpdated]);

  // Scroll to active search match page
  useEffect(() => {
    if (matches.length === 0) return;
    const active = matches[activeMatchGlobalIndex];
    if (!active) return;

    setVisiblePages((prev) => {
      const next = new Set(prev);
      next.add(active.pageNumber);
      return next;
    });

    const pageEl = pageElementsRef.current.get(active.pageNumber);
    if (pageEl) {
      const activeMark = pageEl.querySelector('[data-active-search-match="true"]');
      if (activeMark) {
        activeMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [matches, activeMatchGlobalIndex]);

  if (!pdfDoc) return null;

  const activeMatch = matches[activeMatchGlobalIndex] ?? null;

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 overflow-y-auto overflow-x-auto bg-bg-subtle/75 px-2 py-4 sm:px-6 sm:py-6"
    >
      <div className="mx-auto flex flex-col items-center gap-4">
        {pageDimensions.map((dims, idx) => {
          const pageNum = idx + 1;
          return (
            <PdfPageCanvas
              key={pageNum}
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              scale={zoomScale}
              baseDimensions={dims}
              isVisible={visiblePages.has(pageNum)}
              searchQuery={searchQuery}
              activeMatchIndexOnPage={
                activeMatch && activeMatch.pageNumber === pageNum
                  ? activeMatch.matchIndexOnPage
                  : null
              }
              registerPageElement={registerPageElement}
            />
          );
        })}
      </div>
    </div>
  );
}
