import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, FileX2 } from 'lucide-react';
import { PDFToolbar, type FitMode } from '../../components/pdf/PDFToolbar';
import { PDFViewer, type SearchMatch } from '../../components/pdf/PDFViewer';
import { LoadingState, SupabaseConfigNotice } from '../../components/StateViews';
import { recordRecentlyViewed } from '../../lib/localLibrary';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  downloadMaterialPdf,
  fetchPublishedMaterialForReader,
  requestSignedPdfUrl,
} from '../../services/publicLibrary';
import type { MaterialWithSubject } from '../../types/database';

function classifyPdfError(err: unknown): { title: string; message: string; mayBeExpiredUrl: boolean } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('401') || lower.includes('403') || lower.includes('expired') || lower.includes('jwt')) {
    return {
      title: 'Authorization expired or denied',
      message: 'Your temporary access link expired or access was denied.',
      mayBeExpiredUrl: true,
    };
  }
  if (lower.includes('404') || lower.includes('not found') || lower.includes('missing')) {
    return {
      title: 'Document file missing',
      message: 'This PDF could not be located or is no longer published.',
      mayBeExpiredUrl: false,
    };
  }
  if (lower.includes('invalidpdf') || lower.includes('corrupt') || lower.includes('invalid pdf')) {
    return {
      title: 'Invalid or corrupted PDF',
      message: 'The PDF file appears to be damaged or unreadable.',
      mayBeExpiredUrl: false,
    };
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return {
      title: 'Network error',
      message: 'Check your internet connection and try loading the PDF again.',
      mayBeExpiredUrl: false,
    };
  }
  return {
    title: 'Unable to open PDF',
    message: raw || 'An unexpected error occurred while loading this document.',
    mayBeExpiredUrl: false,
  };
}

export function ReaderPage() {
  const { materialId = '' } = useParams<{ materialId: string }>();
  const readerContainerRef = useRef<HTMLDivElement | null>(null);

  const [material, setMaterial] = useState<MaterialWithSubject | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(isSupabaseConfigured);
  const [errorInfo, setErrorInfo] = useState<{ title: string; message: string } | null>(null);
  const [retriedExpiredUrl, setRetriedExpiredUrl] = useState(false);

  // Viewer controls state
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scrollToPageRequest, setScrollToPageRequest] = useState<{ page: number; seq: number } | null>(null);
  const [fitMode, setFitMode] = useState<FitMode>('width');
  const [zoomScale, setZoomScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // In-PDF search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([]);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [searchingText, setSearchingText] = useState(false);
  const [isScannedPdf, setIsScannedPdf] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const fetchAccessUrl = useCallback(async (id: string) => {
    const res = await requestSignedPdfUrl(id, { download: false });
    setSignedUrl(res.signedUrl);
  }, []);

  const loadMaterialAndUrl = useCallback(async () => {
    if (!isSupabaseConfigured || !materialId) {
      setLoadingMeta(false);
      return;
    }

    setLoadingMeta(true);
    setErrorInfo(null);
    setRetriedExpiredUrl(false);

    try {
      const doc = await fetchPublishedMaterialForReader(materialId);
      if (!doc) {
        setMaterial(null);
        setErrorInfo({
          title: 'Document unavailable',
          message: 'This material may be unpublished, deleted, or part of an inactive subject.',
        });
        setLoadingMeta(false);
        return;
      }

      setMaterial(doc);
      recordRecentlyViewed({
        id: doc.id,
        title: doc.title,
        category: doc.category,
        subjectName: doc.subject?.name ?? 'Subject',
        subjectSlug: doc.subject?.slug ?? '',
        fileSize: doc.file_size,
        publishedAt: doc.published_at,
      });

      await fetchAccessUrl(doc.id);
    } catch (err) {
      const classified = classifyPdfError(err);
      setErrorInfo({ title: classified.title, message: classified.message });
    } finally {
      setLoadingMeta(false);
    }
  }, [materialId, fetchAccessUrl]);

  useEffect(() => {
    loadMaterialAndUrl();
  }, [loadMaterialAndUrl]);

  // Listen to fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!readerContainerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await readerContainerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported mobile browsers
    }
  };

  const handlePdfLoadError = useCallback(
    async (err: unknown) => {
      const classified = classifyPdfError(err);
      // Automatically request a fresh authorized signed URL once if the URL expired
      if (classified.mayBeExpiredUrl && !retriedExpiredUrl && materialId) {
        setRetriedExpiredUrl(true);
        try {
          await fetchAccessUrl(materialId);
          return;
        } catch (retryErr) {
          const retryClassified = classifyPdfError(retryErr);
          setErrorInfo({ title: retryClassified.title, message: retryClassified.message });
          return;
        }
      }
      setErrorInfo({ title: classified.title, message: classified.message });
    },
    [retriedExpiredUrl, materialId, fetchAccessUrl]
  );

  const handleDocumentLoaded = useCallback((pages: number, scanned: boolean) => {
    setNumPages(pages);
    setCurrentPage(1);
    setIsScannedPdf(scanned);
  }, []);

  const handleGoToPage = (page: number) => {
    setCurrentPage(page);
    setScrollToPageRequest((prev) => ({ page, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleZoomIn = () => {
    setFitMode('custom');
    setZoomScale((prev) => Math.min(3, Number((prev + 0.15).toFixed(2))));
  };

  const handleZoomOut = () => {
    setFitMode('custom');
    setZoomScale((prev) => Math.max(0.4, Number((prev - 0.15).toFixed(2))));
  };

  const handleSearchMatchesUpdated = useCallback((matches: SearchMatch[], searching: boolean) => {
    setSearchMatches(matches);
    setSearchingText(searching);
    setActiveMatchIndex(0);
  }, []);

  const handleDownload = async () => {
    if (!material || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadMaterialPdf(
        material.id,
        material.original_filename ?? `${material.title}.pdf`
      );
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to download PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const backTo = material?.subject?.slug ? `/library/${material.subject.slug}` : '/library';
  const backLabel = material?.subject?.name ? `Back to ${material.subject.name}` : 'Back to Subject';

  return (
    <div
      ref={readerContainerRef}
      className="flex h-screen w-full flex-col overflow-hidden bg-bg-page text-text-primary"
    >
      <PDFToolbar
        title={material?.title ?? 'PDF Reader'}
        backTo={backTo}
        backLabel={backLabel}
        currentPage={currentPage}
        numPages={numPages}
        onGoToPage={handleGoToPage}
        zoomPercent={Math.round(zoomScale * 100)}
        fitMode={fitMode}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitWidth={() => setFitMode('width')}
        onFitPage={() => setFitMode('page')}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchMatchCount={searchMatches.length}
        activeMatchIndex={activeMatchIndex}
        onNextMatch={() =>
          setActiveMatchIndex((idx) =>
            searchMatches.length ? (idx + 1) % searchMatches.length : 0
          )
        }
        onPrevMatch={() =>
          setActiveMatchIndex((idx) =>
            searchMatches.length
              ? (idx - 1 + searchMatches.length) % searchMatches.length
              : 0
          )
        }
        isScannedPdf={isScannedPdf}
        searchingText={searchingText}
        onDownload={handleDownload}
        downloading={downloading}
      />

      {downloadError && (
        <div role="alert" className="border-b border-danger/30 bg-danger-soft px-4 py-2 text-xs text-danger">
          {downloadError}
        </div>
      )}

      {!isSupabaseConfigured ? (
        <div className="mx-auto max-w-2xl p-6">
          <SupabaseConfigNotice />
        </div>
      ) : loadingMeta ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-sm">
            <LoadingState message="Authorizing and loading PDF..." />
          </div>
        </div>
      ) : errorInfo ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-border-neutral bg-bg-surface p-6 text-center shadow-subtle">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
              {errorInfo.title.includes('missing') ? (
                <FileX2 className="h-6 w-6" />
              ) : (
                <AlertTriangle className="h-6 w-6" />
              )}
            </div>
            <h2 className="font-serif-heading text-xl font-semibold">{errorInfo.title}</h2>
            <p className="text-sm text-text-secondary">{errorInfo.message}</p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={loadMaterialAndUrl}
                className="min-h-[40px] rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
              >
                Retry
              </button>
              <Link
                to={backTo}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-border-neutral bg-bg-page px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle"
              >
                {backLabel}
              </Link>
            </div>
          </div>
        </div>
      ) : signedUrl ? (
        <PDFViewer
          signedUrl={signedUrl}
          zoomScale={zoomScale}
          fitMode={fitMode}
          onFitScaleComputed={setZoomScale}
          onDocumentLoaded={handleDocumentLoaded}
          onCurrentPageChange={setCurrentPage}
          scrollToPageRequest={scrollToPageRequest}
          searchQuery={searchQuery}
          activeMatchGlobalIndex={activeMatchIndex}
          onSearchMatchesUpdated={handleSearchMatchesUpdated}
          onLoadError={handlePdfLoadError}
        />
      ) : null}
    </div>
  );
}
