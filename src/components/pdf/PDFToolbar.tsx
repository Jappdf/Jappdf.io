import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Loader2,
  Maximize,
  Minimize,
  RectangleHorizontal,
  Scan,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';

export type FitMode = 'width' | 'page' | 'custom';

interface PDFToolbarProps {
  title: string;
  backTo: string;
  backLabel: string;
  currentPage: number;
  numPages: number;
  onGoToPage: (page: number) => void;
  zoomPercent: number;
  fitMode: FitMode;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitWidth: () => void;
  onFitPage: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  searchMatchCount: number;
  activeMatchIndex: number;
  onNextMatch: () => void;
  onPrevMatch: () => void;
  isScannedPdf: boolean;
  searchingText: boolean;
  onDownload: () => void;
  downloading: boolean;
}

export function PDFToolbar({
  title,
  backTo,
  backLabel,
  currentPage,
  numPages,
  onGoToPage,
  zoomPercent,
  fitMode,
  onZoomIn,
  onZoomOut,
  onFitWidth,
  onFitPage,
  isFullscreen,
  onToggleFullscreen,
  searchQuery,
  onSearchQueryChange,
  searchMatchCount,
  activeMatchIndex,
  onNextMatch,
  onPrevMatch,
  isScannedPdf,
  searchingText,
  onDownload,
  downloading,
}: PDFToolbarProps) {
  const [pageInput, setPageInput] = useState(String(currentPage));
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  const commitPageInput = () => {
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed) && numPages > 0) {
      const clamped = Math.min(Math.max(1, parsed), numPages);
      setPageInput(String(clamped));
      onGoToPage(clamped);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handlePageFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    commitPageInput();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border-neutral bg-bg-surface/95 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Left: Back + Title */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Link
            to={backTo}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-border-neutral bg-bg-page px-2.5 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary sm:px-3"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{backLabel}</span>
          </Link>

          <h1 className="min-w-0 truncate font-serif-heading text-base font-semibold text-text-primary sm:text-lg">
            {title}
          </h1>
        </div>

        {/* Center: Page controls */}
        <div className="flex items-center gap-1 rounded-lg border border-border-neutral bg-bg-page px-1.5 py-1">
          <button
            type="button"
            disabled={numPages === 0 || currentPage <= 1}
            onClick={() => onGoToPage(Math.max(1, currentPage - 1))}
            aria-label="Previous page"
            title="Previous page"
            className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <form onSubmit={handlePageFormSubmit} className="flex items-center gap-1 px-1">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Current page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageInput}
              disabled={numPages === 0}
              className="h-7 w-11 rounded border border-border-neutral bg-bg-surface text-center font-mono text-xs text-text-primary focus:border-accent focus:outline-none"
            />
            <span className="font-mono text-xs text-text-muted">/ {numPages || '—'}</span>
          </form>

          <button
            type="button"
            disabled={numPages === 0 || currentPage >= numPages}
            onClick={() => onGoToPage(Math.min(numPages, currentPage + 1))}
            aria-label="Next page"
            title="Next page"
            className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary hover:bg-bg-subtle disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Right: Zoom, Fit, Search, Fullscreen, Download */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden items-center gap-1 rounded-lg border border-border-neutral bg-bg-page px-1 py-0.5 md:flex">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom out"
              title="Zoom out"
              className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary hover:bg-bg-subtle"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[46px] text-center font-mono text-xs font-medium text-text-primary">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom in"
              title="Zoom in"
              className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary hover:bg-bg-subtle"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile compact zoom */}
          <div className="flex items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom out"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-secondary"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="font-mono text-xs text-text-secondary">{zoomPercent}%</span>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom in"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-secondary"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onFitWidth}
            title="Fit width"
            aria-label="Fit width"
            className={`hidden min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:inline-flex ${
              fitMode === 'width'
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
            }`}
          >
            <RectangleHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Fit Width</span>
          </button>

          <button
            type="button"
            onClick={onFitPage}
            title="Fit page"
            aria-label="Fit page"
            className={`hidden min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:inline-flex ${
              fitMode === 'page'
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
            }`}
          >
            <Scan className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Fit Page</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-expanded={searchOpen}
            aria-label="Search inside PDF"
            title="Search inside PDF"
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              searchOpen
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-secondary hover:bg-bg-subtle sm:flex"
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </button>

          <ThemeToggle compact />

          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-text transition-colors hover:bg-accent-hover disabled:opacity-60 sm:px-3.5"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{downloading ? 'Preparing...' : 'Download'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible in-PDF Search Bar */}
      {searchOpen && (
        <div className="border-t border-border-neutral bg-bg-subtle/70 px-3 py-2 sm:px-5">
          {isScannedPdf ? (
            <p className="text-xs text-text-secondary">
              This appears to be a scanned image-only PDF. Text search is unavailable for this
              document.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 max-w-sm">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (e.shiftKey) onPrevMatch();
                      else onNextMatch();
                    }
                  }}
                  placeholder="Find in document..."
                  aria-label="Find in document"
                  className="h-8 w-full rounded-md border border-border-neutral bg-bg-surface pl-8 pr-3 text-xs text-text-primary focus:border-accent focus:outline-none"
                />
              </div>

              {searchingText ? (
                <span className="text-xs text-text-muted">Searching...</span>
              ) : searchQuery.trim() ? (
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs text-text-secondary">
                    {searchMatchCount > 0
                      ? `${activeMatchIndex + 1} of ${searchMatchCount}`
                      : '0 matches'}
                  </span>
                  <button
                    type="button"
                    disabled={searchMatchCount === 0}
                    onClick={onPrevMatch}
                    aria-label="Previous match"
                    className="flex h-7 w-7 items-center justify-center rounded border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={searchMatchCount === 0}
                    onClick={onNextMatch}
                    aria-label="Next match"
                    className="flex h-7 w-7 items-center justify-center rounded border border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle disabled:opacity-40"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  onSearchQueryChange('');
                  setSearchOpen(false);
                }}
                aria-label="Close document search"
                className="ml-auto flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-bg-surface hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
