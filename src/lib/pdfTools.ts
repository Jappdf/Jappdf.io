import JSZip from 'jszip';
import {
  decodePDFRawStream,
  degrees,
  PageSizes,
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
} from 'pdf-lib';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { ensurePdfWorkerConfigured } from './pdfWorker';
import { validatePdfFile } from './format';
import {
  canvasToEncodedBytes,
  drawSourceToJpegBytes,
  loadImageElement,
  loadImageElementFromBytes,
  triggerFileDownload,
} from './imageTools';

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
  preservedVectors?: boolean;
  recompressedImages?: number;
}

export interface PdfPageThumbnail {
  originalIndex: number;
  pageNumber: number;
  width: number;
  height: number;
  previewUrl: string | null;
}

export interface RenderedPdfImagePage {
  pageNumber: number;
  filename: string;
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  size: number;
  bytes: Uint8Array;
  previewUrl: string;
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
      const { jpgBytes, width: targetW, height: targetH } = await drawSourceToJpegBytes(
        img,
        natW,
        natH,
        maxDim,
        options.quality
      );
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

interface PresetSettings {
  maxImageDim: number;
  jpegQuality: number;
  fallbackRenderScale: number;
  fallbackJpegQuality: number;
}

const PRESET_CONFIG: Record<CompressionPreset, PresetSettings> = {
  light: {
    maxImageDim: 2400,
    jpegQuality: 0.86,
    fallbackRenderScale: 2.2,
    fallbackJpegQuality: 0.86,
  },
  balanced: {
    maxImageDim: 1800,
    jpegQuality: 0.74,
    fallbackRenderScale: 1.8,
    fallbackJpegQuality: 0.76,
  },
  maximum: {
    maxImageDim: 1400,
    jpegQuality: 0.58,
    fallbackRenderScale: 1.45,
    fallbackJpegQuality: 0.62,
  },
};

const MIN_IMAGE_PIXELS_TO_RECOMPRESS = 150 * 150;
const MIN_IMAGE_BYTES_TO_RECOMPRESS = 20_000;
const VECTOR_CHARS_PER_PAGE_THRESHOLD = 25;

function canUseCanvas(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(testCanvas.getContext('2d'));
  } catch {
    return false;
  }
}

function lookupDictNumber(dict: PDFDict, key: string): number | null {
  const num = dict.lookupMaybe(PDFName.of(key), PDFNumber);
  return num ? num.asNumber() : null;
}

function resolveColorChannels(pdfDoc: PDFDocument, dict: PDFDict): 1 | 3 | null {
  const rawCs = dict.get(PDFName.of('ColorSpace'));
  const resolved = pdfDoc.context.lookup(rawCs);
  if (resolved === PDFName.of('DeviceRGB')) return 3;
  if (resolved === PDFName.of('DeviceGray')) return 1;

  if (resolved instanceof PDFArray && resolved.size() >= 2) {
    const family = pdfDoc.context.lookup(resolved.get(0));
    if (family === PDFName.of('ICCBased')) {
      const profile = resolved.lookupMaybe(1, PDFRawStream);
      if (profile) {
        const channels = lookupDictNumber(profile.dict, 'N');
        if (channels === 3 || channels === 1) return channels;
      }
    }
  }
  return null;
}

function resolveSingleFilterName(pdfDoc: PDFDocument, dict: PDFDict): PDFName | null {
  const rawFilter = dict.get(PDFName.of('Filter'));
  if (!rawFilter) return null;
  const resolved = pdfDoc.context.lookup(rawFilter);
  if (resolved instanceof PDFName) return resolved;
  if (resolved instanceof PDFArray && resolved.size() === 1) {
    const first = pdfDoc.context.lookup(resolved.get(0));
    if (first instanceof PDFName) return first;
  }
  return null;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterPngScanlines(
  encoded: Uint8Array,
  width: number,
  height: number,
  colors: number
): Uint8Array | null {
  const rowBytes = width * colors;
  const stride = rowBytes + 1;
  if (encoded.byteLength < height * stride) return null;

  const out = new Uint8Array(height * rowBytes);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    const outRowStart = y * rowBytes;
    const prevRowStart = (y - 1) * rowBytes;
    const filterType = encoded[rowStart];

    for (let x = 0; x < rowBytes; x += 1) {
      const val = encoded[rowStart + 1 + x];
      const left = x >= colors ? out[outRowStart + x - colors] : 0;
      const up = y > 0 ? out[prevRowStart + x] : 0;
      const upLeft = x >= colors && y > 0 ? out[prevRowStart + x - colors] : 0;

      if (filterType === 0) {
        out[outRowStart + x] = val;
      } else if (filterType === 1) {
        out[outRowStart + x] = (val + left) & 0xff;
      } else if (filterType === 2) {
        out[outRowStart + x] = (val + up) & 0xff;
      } else if (filterType === 3) {
        out[outRowStart + x] = (val + ((left + up) >> 1)) & 0xff;
      } else if (filterType === 4) {
        out[outRowStart + x] = (val + paethPredictor(left, up, upLeft)) & 0xff;
      } else {
        return null;
      }
    }
  }
  return out;
}

async function recompressPixelBufferToJpeg(
  pixels: Uint8Array,
  width: number,
  height: number,
  channels: 1 | 3,
  cfg: PresetSettings
): Promise<{ jpgBytes: Uint8Array; width: number; height: number } | null> {
  if (pixels.byteLength !== width * height * channels) return null;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return null;

  const rgba = new Uint8ClampedArray(width * height * 4);
  if (channels === 3) {
    for (let i = 0, p = 0; i < pixels.length; i += 3, p += 4) {
      rgba[p] = pixels[i];
      rgba[p + 1] = pixels[i + 1];
      rgba[p + 2] = pixels[i + 2];
      rgba[p + 3] = 255;
    }
  } else {
    for (let i = 0, p = 0; i < pixels.length; i += 1, p += 4) {
      const gray = pixels[i];
      rgba[p] = gray;
      rgba[p + 1] = gray;
      rgba[p + 2] = gray;
      rgba[p + 3] = 255;
    }
  }

  try {
    srcCtx.putImageData(new ImageData(rgba, width, height), 0, 0);
    return await drawSourceToJpegBytes(
      srcCanvas,
      width,
      height,
      cfg.maxImageDim,
      cfg.jpegQuality
    );
  } finally {
    srcCanvas.width = 0;
    srcCanvas.height = 0;
  }
}

function buildOptimizedJpegImageStream(
  pdfDoc: PDFDocument,
  sourceDict: PDFDict,
  jpgBytes: Uint8Array,
  width: number,
  height: number
): PDFRawStream {
  const dict: Record<string, unknown> = {
    Type: PDFName.of('XObject'),
    Subtype: PDFName.of('Image'),
    Width: PDFNumber.of(width),
    Height: PDFNumber.of(height),
    ColorSpace: PDFName.of('DeviceRGB'),
    BitsPerComponent: PDFNumber.of(8),
    Filter: PDFName.of('DCTDecode'),
  };
  const interpolate = sourceDict.get(PDFName.of('Interpolate'));
  if (interpolate) {
    dict.Interpolate = interpolate;
  }
  return pdfDoc.context.stream(jpgBytes, dict as never);
}

/**
 * Pass 1: Structure & embedded image XObject compression inside pdf-lib.
 * Preserves 100% of vector text, fonts, clickable links, outlines, and masks.
 */
async function optimizePdfInPlace(
  inputBytes: Uint8Array,
  cfg: PresetSettings,
  onStep?: (current: number, total: number) => void
): Promise<{ pdfBytes: Uint8Array; pageCount: number; recompressedImages: number }> {
  const pdfDoc = await PDFDocument.load(inputBytes, {
    updateMetadata: false,
    ignoreEncryption: false,
  });

  if (pdfDoc.isEncrypted) {
    throw new Error('Password-protected or encrypted PDFs cannot be compressed.');
  }

  const pageCount = pdfDoc.getPageCount();
  const entries = pdfDoc.context.enumerateIndirectObjects();

  // Never modify soft-mask images or objects carrying transparency masks
  const protectedRefs = new Set<PDFRef>();
  for (const [, obj] of entries) {
    if (obj instanceof PDFRawStream || obj instanceof PDFDict) {
      const dict = obj instanceof PDFRawStream ? obj.dict : obj;
      const smask = dict.get(PDFName.of('SMask'));
      if (smask instanceof PDFRef) protectedRefs.add(smask);
      const mask = dict.get(PDFName.of('Mask'));
      if (mask instanceof PDFRef) protectedRefs.add(mask);
    }
  }

  const canvasReady = canUseCanvas();
  const imageCandidates: [PDFRef, PDFRawStream][] = [];
  let recompressedImages = 0;

  for (const [ref, obj] of entries) {
    if (!(obj instanceof PDFRawStream)) continue;
    const { dict } = obj;
    const subtype = dict.get(PDFName.of('Subtype'));

    // Compress uncompressed non-image streams (content/font/metadata) losslessly
    if (subtype !== PDFName.of('Image')) {
      if (!dict.has(PDFName.of('Filter')) && obj.contents.byteLength > 256) {
        const compressed = pdfDoc.context.flateStream(obj.contents);
        if (compressed.contents.byteLength < obj.contents.byteLength) {
          const newDict = dict.clone(pdfDoc.context);
          newDict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
          newDict.set(PDFName.of('Length'), PDFNumber.of(compressed.contents.byteLength));
          pdfDoc.context.assign(ref, PDFRawStream.of(newDict, compressed.contents));
        }
      }
      continue;
    }

    if (!canvasReady || protectedRefs.has(ref)) continue;
    if (
      dict.has(PDFName.of('SMask')) ||
      dict.has(PDFName.of('Mask')) ||
      dict.has(PDFName.of('Decode')) ||
      dict.get(PDFName.of('ImageMask')) === PDFBool.True
    ) {
      continue;
    }

    if (obj.contents.byteLength < MIN_IMAGE_BYTES_TO_RECOMPRESS) continue;
    const width = lookupDictNumber(dict, 'Width');
    const height = lookupDictNumber(dict, 'Height');
    if (!width || !height || width * height < MIN_IMAGE_PIXELS_TO_RECOMPRESS) continue;

    imageCandidates.push([ref, obj]);
  }

  for (let idx = 0; idx < imageCandidates.length; idx += 1) {
    const [ref, stream] = imageCandidates[idx];
    onStep?.(idx + 1, imageCandidates.length);

    const channels = resolveColorChannels(pdfDoc, stream.dict);
    if (!channels) continue;

    const filter = resolveSingleFilterName(pdfDoc, stream.dict);

    if (filter === PDFName.of('DCTDecode')) {
      try {
        const { img, cleanup } = await loadImageElementFromBytes(stream.contents, 'image/jpeg');
        try {
          const natW = img.naturalWidth || img.width;
          const natH = img.naturalHeight || img.height;
          const encoded = await drawSourceToJpegBytes(
            img,
            natW,
            natH,
            cfg.maxImageDim,
            cfg.jpegQuality
          );
          if (encoded.jpgBytes.byteLength < stream.contents.byteLength * 0.92) {
            pdfDoc.context.assign(
              ref,
              buildOptimizedJpegImageStream(
                pdfDoc,
                stream.dict,
                encoded.jpgBytes,
                encoded.width,
                encoded.height
              )
            );
            recompressedImages += 1;
          }
        } finally {
          cleanup();
        }
      } catch {
        // Leave original image untouched if browser cannot decode its JPEG variant
      }
      continue;
    }

    if (!filter || filter === PDFName.of('FlateDecode')) {
      const bpc = lookupDictNumber(stream.dict, 'BitsPerComponent') ?? 8;
      if (bpc !== 8) continue;

      const width = lookupDictNumber(stream.dict, 'Width');
      const height = lookupDictNumber(stream.dict, 'Height');
      if (!width || !height) continue;

      try {
        let pixels = decodePDFRawStream(stream).decode();
        const decodeParms = stream.dict.lookupMaybe(PDFName.of('DecodeParms'), PDFDict);
        if (decodeParms) {
          const predictor = lookupDictNumber(decodeParms, 'Predictor') ?? 1;
          if (predictor >= 10 && predictor <= 15) {
            const cols = lookupDictNumber(decodeParms, 'Columns') ?? width;
            const colors = lookupDictNumber(decodeParms, 'Colors') ?? channels;
            const parmBpc = lookupDictNumber(decodeParms, 'BitsPerComponent') ?? 8;
            if (cols !== width || colors !== channels || parmBpc !== 8) continue;
            const unfiltered = unfilterPngScanlines(pixels, width, height, channels);
            if (!unfiltered) continue;
            pixels = unfiltered;
          } else if (predictor !== 1) {
            continue;
          }
        }

        const encoded = await recompressPixelBufferToJpeg(pixels, width, height, channels, cfg);
        if (encoded && encoded.jpgBytes.byteLength < stream.contents.byteLength * 0.85) {
          pdfDoc.context.assign(
            ref,
            buildOptimizedJpegImageStream(
              pdfDoc,
              stream.dict,
              encoded.jpgBytes,
              encoded.width,
              encoded.height
            )
          );
          recompressedImages += 1;
        }
      } catch {
        // Leave original image stream intact on any unsupported DecodeParms variant
      }
    }
  }

  const pdfBytes = await pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });

  return { pdfBytes, pageCount, recompressedImages };
}

async function detectVectorText(inputBytes: Uint8Array): Promise<boolean> {
  try {
    const pdfjs = ensurePdfWorkerConfigured();
    const loadingTask: PDFDocumentLoadingTask = pdfjs.getDocument({ data: inputBytes.slice() });
    let doc: PDFDocumentProxy | null = null;
    try {
      doc = await loadingTask.promise;
      const samplePages = Math.min(5, doc.numPages);
      if (samplePages === 0) return false;
      let totalChars = 0;
      for (let i = 1; i <= samplePages; i += 1) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join('')
          .replace(/\s+/g, '');
        totalChars += text.length;
        page.cleanup();
      }
      return totalChars / samplePages >= VECTOR_CHARS_PER_PAGE_THRESHOLD;
    } finally {
      await doc?.cleanup().catch(() => undefined);
      await loadingTask.destroy().catch(() => undefined);
    }
  } catch {
    // When PDF.js worker is unavailable (e.g. headless test envs), avoid rasterization
    return true;
  }
}

/**
 * Pass 2 (Scanned PDF Fallback): Only used when Pass 1 achieved minimal savings on
 * an image-only scanned PDF with no selectable vector text. Uses high readable DPI.
 */
async function recompressScannedPagesHighDpi(
  inputBytes: Uint8Array,
  cfg: PresetSettings,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<Uint8Array> {
  const pdfjs = ensurePdfWorkerConfigured();
  let loadingTask: PDFDocumentLoadingTask | null = null;
  let sourceDoc: PDFDocumentProxy | null = null;

  try {
    loadingTask = pdfjs.getDocument({ data: inputBytes.slice() });
    sourceDoc = await loadingTask.promise;
    const totalPages = sourceDoc.numPages;
    const outDoc = await PDFDocument.create();

    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      onProgress?.(pageNum, totalPages);
      const page = await sourceDoc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const renderViewport = page.getViewport({ scale: cfg.fallbackRenderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderViewport.width));
      canvas.height = Math.max(1, Math.floor(renderViewport.height));

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;

      const jpgBytes = await canvasToEncodedBytes(canvas, 'image/jpeg', cfg.fallbackJpegQuality);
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

    return await outDoc.save({ useObjectStreams: true });
  } finally {
    await sourceDoc?.cleanup().catch(() => undefined);
    await loadingTask?.destroy().catch(() => undefined);
  }
}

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
  const inputBytes = new Uint8Array(await file.arrayBuffer());

  onProgress?.(1, 1);
  const pass1 = await optimizePdfInPlace(inputBytes, cfg, onProgress);

  const pass1SavedEnough = pass1.pdfBytes.byteLength < inputBytes.byteLength * 0.9;
  if (pass1SavedEnough || !canUseCanvas()) {
    return {
      pdfBytes: pass1.pdfBytes,
      inputSize: file.size,
      outputSize: pass1.pdfBytes.byteLength,
      pageCount: pass1.pageCount,
      preservedVectors: true,
      recompressedImages: pass1.recompressedImages,
    };
  }

  // Only consider scanned-page fallback when document has virtually no vector text
  const hasVectorText = await detectVectorText(inputBytes);
  if (hasVectorText) {
    return {
      pdfBytes: pass1.pdfBytes,
      inputSize: file.size,
      outputSize: pass1.pdfBytes.byteLength,
      pageCount: pass1.pageCount,
      preservedVectors: true,
      recompressedImages: pass1.recompressedImages,
    };
  }

  const pass2Bytes = await recompressScannedPagesHighDpi(inputBytes, cfg, onProgress);
  if (pass2Bytes.byteLength < pass1.pdfBytes.byteLength) {
    return {
      pdfBytes: pass2Bytes,
      inputSize: file.size,
      outputSize: pass2Bytes.byteLength,
      pageCount: pass1.pageCount,
      preservedVectors: false,
      recompressedImages: pass1.pageCount,
    };
  }

  return {
    pdfBytes: pass1.pdfBytes,
    inputSize: file.size,
    outputSize: pass1.pdfBytes.byteLength,
    pageCount: pass1.pageCount,
    preservedVectors: true,
    recompressedImages: pass1.recompressedImages,
  };
}

export async function mergePdfFiles(
  files: File[],
  onProgress?: (currentFile: number, totalFiles: number) => void
): Promise<PdfToolResult> {
  if (files.length < 2) {
    throw new Error('Select at least 2 PDF files to merge.');
  }

  const merged = await PDFDocument.create();
  let inputSize = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    onProgress?.(i + 1, files.length);

    const check = await validatePdfFile(file);
    if (!check.valid) {
      throw new Error(check.error ?? `Invalid PDF file "${file.name}".`);
    }

    inputSize += file.size;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const srcDoc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });

    if (srcDoc.isEncrypted) {
      throw new Error(`"${file.name}" is encrypted and cannot be merged in the browser.`);
    }

    const copiedPages = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
    for (const page of copiedPages) {
      merged.addPage(page);
    }
  }

  const pdfBytes = await merged.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });

  return {
    pdfBytes,
    inputSize,
    outputSize: pdfBytes.byteLength,
    pageCount: merged.getPageCount(),
  };
}

export async function getPdfPageThumbnails(file: File): Promise<PdfPageThumbnail[]> {
  const check = await validatePdfFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid PDF file.');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false, updateMetadata: false });
  if (pdfDoc.isEncrypted) {
    throw new Error('Encrypted PDFs cannot be edited in the browser.');
  }

  const totalPages = pdfDoc.getPageCount();
  const thumbnails: PdfPageThumbnail[] = [];

  if (!canUseCanvas()) {
    for (let i = 0; i < totalPages; i += 1) {
      const size = pdfDoc.getPage(i).getSize();
      thumbnails.push({
        originalIndex: i,
        pageNumber: i + 1,
        width: size.width,
        height: size.height,
        previewUrl: null,
      });
    }
    return thumbnails;
  }

  const pdfjs = ensurePdfWorkerConfigured();
  let loadingTask: PDFDocumentLoadingTask | null = null;
  let doc: PDFDocumentProxy | null = null;

  try {
    loadingTask = pdfjs.getDocument({ data: bytes.slice() });
    doc = await loadingTask.promise;

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
      const page = await doc.getPage(pageNum);
      const base = page.getViewport({ scale: 1 });
      const thumbScale = Math.min(0.45, 220 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale: Math.max(0.2, thumbScale) });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      let previewUrl: string | null = null;

      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        previewUrl = canvas.toDataURL('image/jpeg', 0.72);
      }

      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      thumbnails.push({
        originalIndex: pageNum - 1,
        pageNumber: pageNum,
        width: base.width,
        height: base.height,
        previewUrl,
      });
    }
    return thumbnails;
  } catch {
    // Graceful metadata fallback if thumbnail worker fails
    return Array.from({ length: totalPages }, (_, i) => {
      const size = pdfDoc.getPage(i).getSize();
      return {
        originalIndex: i,
        pageNumber: i + 1,
        width: size.width,
        height: size.height,
        previewUrl: null,
      };
    });
  } finally {
    await doc?.cleanup().catch(() => undefined);
    await loadingTask?.destroy().catch(() => undefined);
  }
}

export async function saveEditedPdfPages(
  file: File,
  pageOps: { originalIndex: number; addedRotation: number }[]
): Promise<PdfToolResult> {
  if (pageOps.length === 0) {
    throw new Error('Keep at least 1 page before exporting the PDF.');
  }

  const check = await validatePdfFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid PDF file.');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const srcDoc = await PDFDocument.load(bytes, {
    ignoreEncryption: false,
    updateMetadata: false,
  });

  if (srcDoc.isEncrypted) {
    throw new Error('Encrypted PDFs cannot be edited in the browser.');
  }

  const outDoc = await PDFDocument.create();
  const indices = pageOps.map((p) => p.originalIndex);
  const copiedPages = await outDoc.copyPages(srcDoc, indices);

  copiedPages.forEach((page, i) => {
    const addedRot = pageOps[i].addedRotation;
    if (addedRot !== 0) {
      const currentAngle = page.getRotation().angle;
      page.setRotation(degrees((currentAngle + addedRot) % 360));
    }
    outDoc.addPage(page);
  });

  const pdfBytes = await outDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });

  return {
    pdfBytes,
    inputSize: file.size,
    outputSize: pdfBytes.byteLength,
    pageCount: outDoc.getPageCount(),
    preservedVectors: true,
  };
}

export async function convertPdfToImages(
  file: File,
  options: {
    format: 'image/png' | 'image/jpeg';
    scale: number;
    quality: number;
  },
  onProgress?: (current: number, total: number) => void
): Promise<RenderedPdfImagePage[]> {
  const check = await validatePdfFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid PDF file.');
  }

  const inputBytes = new Uint8Array(await file.arrayBuffer());
  const pdfjs = ensurePdfWorkerConfigured();
  let loadingTask: PDFDocumentLoadingTask | null = null;
  let doc: PDFDocumentProxy | null = null;
  const baseName = file.name.replace(/\.pdf$/i, '') || 'document';
  const ext = options.format === 'image/png' ? 'png' : 'jpg';

  try {
    loadingTask = pdfjs.getDocument({ data: inputBytes.slice() });
    doc = await loadingTask.promise;
    const total = doc.numPages;
    const outputs: RenderedPdfImagePage[] = [];

    for (let pageNum = 1; pageNum <= total; pageNum += 1) {
      onProgress?.(pageNum, total);
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: options.scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const bytes = await canvasToEncodedBytes(canvas, options.format, options.quality);
      const padded = String(pageNum).padStart(2, '0');
      const previewBlob = new Blob([bytes.slice()], { type: options.format });

      outputs.push({
        pageNumber: pageNum,
        filename: `${baseName}-page-${padded}.${ext}`,
        mimeType: options.format,
        width: canvas.width,
        height: canvas.height,
        size: bytes.byteLength,
        bytes,
        previewUrl: URL.createObjectURL(previewBlob),
      });

      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }

    return outputs;
  } finally {
    await doc?.cleanup().catch(() => undefined);
    await loadingTask?.destroy().catch(() => undefined);
  }
}

export async function packageImagesAsZip(
  images: Pick<RenderedPdfImagePage, 'filename' | 'bytes'>[]
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const item of images) {
    zip.file(item.filename, item.bytes, { compression: 'STORE' });
  }
  return await zip.generateAsync({ type: 'uint8array' });
}

export function triggerBlobDownload(bytes: Uint8Array, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  triggerFileDownload(bytes, safeName, 'application/pdf');
}
