import { PDFDocument, PageSizes } from 'pdf-lib';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { ensurePdfWorkerConfigured } from './pdfWorker';
import { validatePdfFile } from './format';

export type ImagePdfPageSize = 'fit' | 'a4' | 'letter';
export type CompressionPreset = 'light' | 'balanced' | 'maximum';

export interface ImageToPdfOptions {
  pageSize: ImagePdfPageSize;
  quality: number; // 0.45 to 0.95
  maxDimension?: number;
}

export interface PdfToolResult {
  pdfBytes: Uint8Array;
  inputSize: number;
  outputSize: number;
  pageCount: number;
}

function loadImageElement(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, cleanup: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode image "${file.name}".`));
    };
    img.src = url;
  });
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode image frame.'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality
    );
  });
}

export async function convertImagesToPdf(
  files: File[],
  options: ImageToPdfOptions,
  onProgress?: (current: number, total: number) => void
): Promise<PdfToolResult> {
  if (files.length === 0) {
    throw new Error('Select at least one image file.');
  }

  const maxDim = options.maxDimension ?? 2000;
  const pdfDoc = await PDFDocument.create();
  let inputSize = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    inputSize += file.size;
    onProgress?.(i + 1, files.length);

    const { img, cleanup } = await loadImageElement(file);
    try {
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const targetW = Math.max(1, Math.round(natW * scale));
      const targetH = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }
      // White paper backdrop in case PNG/WEBP has transparent corners
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const jpgBytes = await canvasToJpegBytes(canvas, options.quality);
      const embedded = await pdfDoc.embedJpg(jpgBytes);

      if (options.pageSize === 'fit') {
        const page = pdfDoc.addPage([targetW, targetH]);
        page.drawImage(embedded, { x: 0, y: 0, width: targetW, height: targetH });
      } else {
        const [baseW, baseH] = options.pageSize === 'a4' ? PageSizes.A4 : PageSizes.Letter;
        const landscape = targetW > targetH;
        const pageW = landscape ? baseH : baseW;
        const pageH = landscape ? baseW : baseH;
        const margin = 24;
        const availW = pageW - margin * 2;
        const availH = pageH - margin * 2;
        const ratio = Math.min(availW / targetW, availH / targetH);
        const drawW = targetW * ratio;
        const drawH = targetH * ratio;

        const page = pdfDoc.addPage([pageW, pageH]);
        page.drawImage(embedded, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      }

      canvas.width = 0;
      canvas.height = 0;
    } finally {
      cleanup();
    }
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  return {
    pdfBytes,
    inputSize,
    outputSize: pdfBytes.byteLength,
    pageCount: files.length,
  };
}

const PRESET_CONFIG: Record<CompressionPreset, { renderScale: number; jpegQuality: number }> = {
  light: { renderScale: 1.5, jpegQuality: 0.82 },
  balanced: { renderScale: 1.2, jpegQuality: 0.65 },
  maximum: { renderScale: 0.95, jpegQuality: 0.45 },
};

export async function compressPdfFile(
  file: File,
  preset: CompressionPreset,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfToolResult> {
  const check = await validatePdfFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid PDF file.');
  }

  const cfg = PRESET_CONFIG[preset];
  const pdfjs = ensurePdfWorkerConfigured();
  const inputBytes = new Uint8Array(await file.arrayBuffer());

  let loadingTask: PDFDocumentLoadingTask | null = null;
  let sourceDoc: PDFDocumentProxy | null = null;

  try {
    loadingTask = pdfjs.getDocument({ data: inputBytes });
    sourceDoc = await loadingTask.promise;
    const totalPages = sourceDoc.numPages;

    const outDoc = await PDFDocument.create();

    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      onProgress?.(pageNum, totalPages);
      const page = await sourceDoc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const renderViewport = page.getViewport({ scale: cfg.renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderViewport.width));
      canvas.height = Math.max(1, Math.floor(renderViewport.height));

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;

      const jpgBytes = await canvasToJpegBytes(canvas, cfg.jpegQuality);
      const embedded = await outDoc.embedJpg(jpgBytes);
      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }

    const pdfBytes = await outDoc.save({ useObjectStreams: true });
    return {
      pdfBytes,
      inputSize: file.size,
      outputSize: pdfBytes.byteLength,
      pageCount: totalPages,
    };
  } finally {
    await sourceDoc?.cleanup().catch(() => undefined);
    await loadingTask?.destroy().catch(() => undefined);
  }
}

export function triggerBlobDownload(bytes: Uint8Array, filename: string): void {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
