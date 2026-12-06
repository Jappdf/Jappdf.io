import JSZip from 'jszip';
import mammoth from 'mammoth';
import {
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { validatePdfFile } from './format';
import { ensurePdfWorkerConfigured } from './pdfWorker';
import {
  canvasToEncodedBytes,
  drawSourceToJpegBytes,
  loadImageElementFromBytes,
  triggerFileDownload,
  type FileValidationResult,
} from './imageTools';
import type { PdfToolResult } from './pdfTools';

const MAX_DOCX_BYTES = 50 * 1024 * 1024;

export interface WordCompressionResult {
  docxBytes: Uint8Array;
  inputSize: number;
  outputSize: number;
  compressedImages: number;
  totalImages: number;
}

export interface PdfToWordResult {
  docxBytes: Uint8Array;
  inputSize: number;
  outputSize: number;
  pageCount: number;
  textPages: number;
  imagePages: number;
}

export async function validateDocxFile(file: File): Promise<FileValidationResult> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    return {
      valid: false,
      error: `"${file.name}" is not a .docx file. Save legacy .doc files as .docx first.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" appears to be empty.` };
  }
  if (file.size > MAX_DOCX_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 50 MB size limit.` };
  }

  try {
    const header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (header.byteLength < 2 || header[0] !== 0x50 || header[1] !== 0x4b) {
      return { valid: false, error: `"${file.name}" does not have a valid DOCX archive signature.` };
    }
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    if (!zip.file('word/document.xml')) {
      return { valid: false, error: `"${file.name}" is missing Word document contents.` };
    }
    return { valid: true };
  } catch {
    return { valid: false, error: `Unable to read "${file.name}" as a valid Word (.docx) document.` };
  }
}

/**
 * Replaces common Unicode characters that WinAnsi Helvetica fonts cannot encode
 * with clean readable ASCII equivalents so pdf-lib never fails on symbols.
 */
function toWinAnsiSafeText(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25CF\u25AA]/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, ' ');
}

function wrapTextToWidth(
  text: string,
  font: Awaited<ReturnType<PDFDocument['embedFont']>>,
  fontSize: number,
  maxWidth: number
): string[] {
  const words = toWinAnsiSafeText(text).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) lines.push(currentLine);
      // Break ultra-long unspaced tokens cleanly
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        currentLine = chunk;
      } else {
        currentLine = word;
      }
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}

type DocBlock =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'paragraph'; text: string; bold?: boolean }
  | { kind: 'listItem'; prefix: string; text: string }
  | { kind: 'tableRow'; cells: string[] }
  | { kind: 'image'; mimeType: string; bytes: Uint8Array };

function decodeBase64DataUrl(src: string): { mimeType: string; bytes: Uint8Array } | null {
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(src);
  if (!match) return null;
  const [, mimeType, b64] = match;
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { mimeType, bytes };
  } catch {
    return null;
  }
}

function extractBlocksFromMammothHtml(html: string): DocBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: DocBlock[] = [];

  const walk = (node: Element, listContext?: { ordered: boolean; index: { value: number } }) => {
    const tag = node.tagName.toLowerCase();

    if (/^h[1-6]$/.test(tag)) {
      const text = node.textContent?.trim() ?? '';
      if (text) {
        blocks.push({ kind: 'heading', level: Number(tag[1]), text });
      }
      return;
    }

    if (tag === 'img') {
      const src = node.getAttribute('src') ?? '';
      const decoded = decodeBase64DataUrl(src);
      if (decoded) {
        blocks.push({ kind: 'image', mimeType: decoded.mimeType, bytes: decoded.bytes });
      }
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const ordered = tag === 'ol';
      const counter = { value: 0 };
      for (const child of Array.from(node.children)) {
        walk(child, { ordered, index: counter });
      }
      return;
    }

    if (tag === 'li') {
      if (listContext) listContext.index.value += 1;
      const prefix = listContext?.ordered ? `${listContext.index.value}.` : '-';
      const text = node.textContent?.trim() ?? '';
      if (text) {
        blocks.push({ kind: 'listItem', prefix, text });
      }
      for (const imgEl of Array.from(node.querySelectorAll('img'))) {
        const decoded = decodeBase64DataUrl(imgEl.getAttribute('src') ?? '');
        if (decoded) {
          blocks.push({ kind: 'image', mimeType: decoded.mimeType, bytes: decoded.bytes });
        }
      }
      return;
    }

    if (tag === 'tr') {
      const cells = Array.from(node.children)
        .filter((el) => {
          const cTag = el.tagName.toLowerCase();
          return cTag === 'td' || cTag === 'th';
        })
        .map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        .filter((t) => t.length > 0);
      if (cells.length > 0) {
        blocks.push({ kind: 'tableRow', cells });
      }
      return;
    }

    if (tag === 'p') {
      // Extract any inline images first in document order
      const imgs = Array.from(node.querySelectorAll('img'));
      const text = node.textContent?.trim() ?? '';
      if (text) {
        const onlyBold =
          node.children.length === 1 &&
          (node.children[0].tagName.toLowerCase() === 'strong' ||
            node.children[0].tagName.toLowerCase() === 'b') &&
          node.children[0].textContent?.trim() === text;
        blocks.push({ kind: 'paragraph', text, bold: onlyBold });
      }
      for (const imgEl of imgs) {
        const decoded = decodeBase64DataUrl(imgEl.getAttribute('src') ?? '');
        if (decoded) {
          blocks.push({ kind: 'image', mimeType: decoded.mimeType, bytes: decoded.bytes });
        }
      }
      return;
    }

    for (const child of Array.from(node.children)) {
      walk(child, listContext);
    }
  };

  walk(doc.body);
  return blocks;
}

export interface WordPreviewSummary {
  htmlParagraphsCount: number;
  imageCount: number;
  previewText: string;
}

export async function convertWordToPdf(
  file: File,
  options: { pageSize: 'a4' | 'letter' },
  onProgress?: (stage: string) => void
): Promise<PdfToolResult & { previewText: string }> {
  const check = await validateDocxFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid Word document.');
  }

  onProgress?.('Reading Word document...');
  const arrayBuffer = await file.arrayBuffer();
  // Provide both `arrayBuffer` (browser unzip) and `buffer` (Node/Vitest unzip)
  const mammothInput = {
    arrayBuffer,
    buffer: arrayBuffer as unknown as Buffer,
  } as { arrayBuffer: ArrayBuffer };
  const { value: html } = await mammoth.convertToHtml(mammothInput);
  const blocks = extractBlocksFromMammothHtml(html);

  onProgress?.('Building crisp vector PDF...');
  const pdfDoc = await PDFDocument.create();
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const [pageW, pageH] = options.pageSize === 'a4' ? PageSizes.A4 : PageSizes.Letter;
  const marginX = 52;
  const marginY = 56;
  const maxWidth = pageW - marginX * 2;
  const textColor = rgb(0.11, 0.13, 0.16);
  const ruleColor = rgb(0.84, 0.86, 0.88);

  let page = pdfDoc.addPage([pageW, pageH]);
  let cursorY = pageH - marginY;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < marginY) {
      page = pdfDoc.addPage([pageW, pageH]);
      cursorY = pageH - marginY;
    }
  };

  if (blocks.length === 0) {
    const emptyLine = 'Document had no extractable text or images.';
    page.drawText(emptyLine, { x: marginX, y: cursorY, size: 11, font: regularFont, color: textColor });
  }

  for (const block of blocks) {
    if (block.kind === 'heading') {
      const fontSize = block.level === 1 ? 18 : block.level === 2 ? 14.5 : 12.5;
      const lineHeight = fontSize * 1.38;
      cursorY -= 6;
      const lines = wrapTextToWidth(block.text, boldFont, fontSize, maxWidth);
      for (const line of lines) {
        ensureSpace(lineHeight);
        page.drawText(line, {
          x: marginX,
          y: cursorY,
          size: fontSize,
          font: boldFont,
          color: textColor,
        });
        cursorY -= lineHeight;
      }
      cursorY -= 4;
      continue;
    }

    if (block.kind === 'paragraph') {
      const font = block.bold ? boldFont : regularFont;
      const fontSize = 11;
      const lineHeight = 16;
      const lines = wrapTextToWidth(block.text, font, fontSize, maxWidth);
      for (const line of lines) {
        ensureSpace(lineHeight);
        page.drawText(line, {
          x: marginX,
          y: cursorY,
          size: fontSize,
          font,
          color: textColor,
        });
        cursorY -= lineHeight;
      }
      cursorY -= 6;
      continue;
    }

    if (block.kind === 'listItem') {
      const indent = 14;
      const fontSize = 11;
      const lineHeight = 16;
      const lines = wrapTextToWidth(block.text, regularFont, fontSize, maxWidth - indent);
      lines.forEach((line, idx) => {
        ensureSpace(lineHeight);
        if (idx === 0) {
          page.drawText(toWinAnsiSafeText(block.prefix), {
            x: marginX,
            y: cursorY,
            size: fontSize,
            font: boldFont,
            color: textColor,
          });
        }
        page.drawText(line, {
          x: marginX + indent,
          y: cursorY,
          size: fontSize,
          font: regularFont,
          color: textColor,
        });
        cursorY -= lineHeight;
      });
      cursorY -= 3;
      continue;
    }

    if (block.kind === 'tableRow') {
      const fontSize = 10;
      const lineHeight = 14.5;
      const rowText = block.cells.join('  |  ');
      const lines = wrapTextToWidth(rowText, regularFont, fontSize, maxWidth);
      for (const line of lines) {
        ensureSpace(lineHeight);
        page.drawText(line, {
          x: marginX,
          y: cursorY,
          size: fontSize,
          font: regularFont,
          color: textColor,
        });
        cursorY -= lineHeight;
      }
      ensureSpace(6);
      page.drawLine({
        start: { x: marginX, y: cursorY + 3 },
        end: { x: pageW - marginX, y: cursorY + 3 },
        thickness: 0.5,
        color: ruleColor,
      });
      cursorY -= 5;
      continue;
    }

    if (block.kind === 'image') {
      try {
        let embedded;
        if (block.mimeType === 'image/png') {
          embedded = await pdfDoc.embedPng(block.bytes);
        } else if (block.mimeType === 'image/jpeg' || block.mimeType === 'image/jpg') {
          embedded = await pdfDoc.embedJpg(block.bytes);
        } else if (typeof document !== 'undefined') {
          const { img, cleanup } = await loadImageElementFromBytes(block.bytes, block.mimeType);
          try {
            const { jpgBytes } = await drawSourceToJpegBytes(
              img,
              img.naturalWidth || img.width,
              img.naturalHeight || img.height,
              1800,
              0.85
            );
            embedded = await pdfDoc.embedJpg(jpgBytes);
          } finally {
            cleanup();
          }
        }
        if (embedded) {
          const maxImgH = pageH - marginY * 2;
          const scale = Math.min(1, maxWidth / embedded.width, maxImgH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          ensureSpace(drawH + 10);
          page.drawImage(embedded, {
            x: marginX,
            y: cursorY - drawH,
            width: drawW,
            height: drawH,
          });
          cursorY -= drawH + 10;
        }
      } catch {
        // Skip corrupt image frames gracefully
      }
    }
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  const previewText = blocks
    .map((b) =>
      b.kind === 'heading' || b.kind === 'paragraph' || b.kind === 'listItem'
        ? b.text
        : b.kind === 'tableRow'
          ? b.cells.join(' | ')
          : ''
    )
    .filter(Boolean)
    .slice(0, 6)
    .join('\n');

  return {
    pdfBytes,
    inputSize: file.size,
    outputSize: pdfBytes.byteLength,
    pageCount: pdfDoc.getPageCount(),
    preservedVectors: true,
    previewText,
  };
}

interface TextLineGroup {
  y: number;
  fontSize: number;
  text: string;
}

function buildLinesFromTextItems(
  items: readonly unknown[]
): TextLineGroup[] {
  const positioned: { x: number; y: number; fontSize: number; str: string }[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object' || !('str' in item)) continue;
    const raw = item as { str: string; transform?: number[]; height?: number };
    const text = raw.str;
    if (!text) continue;
    const tr = raw.transform ?? [11, 0, 0, 11, 0, 0];
    const fontSize = Math.max(6, Math.round((raw.height || Math.abs(tr[0]) || 11) * 10) / 10);
    positioned.push({
      x: tr[4] ?? 0,
      y: tr[5] ?? 0,
      fontSize,
      str: text,
    });
  }

  if (positioned.length === 0) return [];

  // Sort top-to-bottom (higher PDF y = higher on page), then left-to-right
  positioned.sort((a, b) => {
    if (Math.abs(a.y - b.y) > 3.5) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: TextLineGroup[] = [];
  let currentY = positioned[0].y;
  let currentParts: { x: number; str: string; fontSize: number }[] = [];

  const flushLine = () => {
    if (currentParts.length === 0) return;
    currentParts.sort((a, b) => a.x - b.x);
    const joined = currentParts
      .map((p) => p.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (joined) {
      const avgFont =
        currentParts.reduce((s, p) => s + p.fontSize, 0) / currentParts.length;
      lines.push({ y: currentY, fontSize: avgFont, text: joined });
    }
    currentParts = [];
  };

  for (const part of positioned) {
    if (Math.abs(part.y - currentY) > 3.5) {
      flushLine();
      currentY = part.y;
    }
    currentParts.push(part);
  }
  flushLine();

  return lines;
}

export async function convertPdfToWord(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfToWordResult> {
  const check = await validatePdfFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid PDF file.');
  }

  const inputBytes = new Uint8Array(await file.arrayBuffer());
  const pdfjs = ensurePdfWorkerConfigured();
  let loadingTask: PDFDocumentLoadingTask | null = null;
  let doc: PDFDocumentProxy | null = null;

  try {
    loadingTask = pdfjs.getDocument({ data: inputBytes.slice() });
    doc = await loadingTask.promise;
    const totalPages = doc.numPages;

    const children: Paragraph[] = [];
    let textPages = 0;
    let imagePages = 0;

    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      onProgress?.(pageNum, totalPages);
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines = buildLinesFromTextItems(content.items);
      const nonSpaceChars = lines.reduce(
        (sum, line) => sum + line.text.replace(/\s+/g, '').length,
        0
      );

      if (nonSpaceChars >= 10) {
        textPages += 1;
        const sortedSizes = [...lines].map((l) => l.fontSize).sort((a, b) => a - b);
        const medianSize = sortedSizes[Math.floor(sortedSizes.length / 2)] || 11;

        let paraBuffer: string[] = [];
        let lastY = lines[0]?.y ?? 0;

        const flushParagraph = () => {
          if (paraBuffer.length === 0) return;
          children.push(
            new Paragraph({
              children: [new TextRun(paraBuffer.join(' '))],
              spacing: { after: 120 },
            })
          );
          paraBuffer = [];
        };

        for (const line of lines) {
          const isHeading = line.fontSize >= medianSize * 1.24 && line.text.length <= 120;
          if (isHeading) {
            flushParagraph();
            children.push(
              new Paragraph({
                heading:
                  line.fontSize >= medianSize * 1.55
                    ? HeadingLevel.HEADING_1
                    : HeadingLevel.HEADING_2,
                children: [new TextRun({ text: line.text, bold: true })],
                spacing: { before: 160, after: 100 },
              })
            );
            lastY = line.y;
            continue;
          }

          if (paraBuffer.length > 0 && Math.abs(lastY - line.y) > line.fontSize * 1.75) {
            flushParagraph();
          }
          paraBuffer.push(line.text);
          lastY = line.y;
        }
        flushParagraph();
      } else if (typeof document !== 'undefined') {
        // Scanned / image-only page: render cleanly so Word doc isn't blank
        const baseViewport = page.getViewport({ scale: 1 });
        const renderViewport = page.getViewport({ scale: 1.75 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));
        const ctx = canvas.getContext('2d');

        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;
          const jpgBytes = await canvasToEncodedBytes(canvas, 'image/jpeg', 0.82);
          const ratio = Math.min(1, 580 / Math.max(baseViewport.width, 1));
          imagePages += 1;
          children.push(
            new Paragraph({
              children: [
                new ImageRun({
                  type: 'jpg',
                  data: jpgBytes,
                  transformation: {
                    width: Math.max(1, Math.round(baseViewport.width * ratio)),
                    height: Math.max(1, Math.round(baseViewport.height * ratio)),
                  },
                }),
              ],
            })
          );
          canvas.width = 0;
          canvas.height = 0;
        }
      }

      if (pageNum < totalPages) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
      page.cleanup();
    }

    if (children.length === 0) {
      children.push(new Paragraph({ children: [new TextRun('')] }));
    }

    const wordDoc = new Document({
      sections: [{ children }],
    });

    const buffer = await Packer.toArrayBuffer(wordDoc);
    const docxBytes = new Uint8Array(buffer);

    return {
      docxBytes,
      inputSize: file.size,
      outputSize: docxBytes.byteLength,
      pageCount: totalPages,
      textPages,
      imagePages,
    };
  } finally {
    await doc?.cleanup().catch(() => undefined);
    await loadingTask?.destroy().catch(() => undefined);
  }
}

export async function compressWordDocx(
  file: File,
  options: { quality: number; maxImageDim: number },
  onProgress?: (current: number, total: number) => void
): Promise<WordCompressionResult> {
  const check = await validateDocxFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Invalid Word document.');
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const mediaEntries: { path: string; ext: string; entry: JSZip.JSZipObject }[] = [];

  zip.forEach((relativePath, zipEntry) => {
    if (
      !zipEntry.dir &&
      relativePath.startsWith('word/media/') &&
      /\.(jpe?g|png|webp|bmp)$/i.test(relativePath)
    ) {
      const extMatch = /\.([^.]+)$/.exec(relativePath);
      mediaEntries.push({
        path: relativePath,
        ext: (extMatch?.[1] ?? 'jpg').toLowerCase(),
        entry: zipEntry,
      });
    }
  });

  let compressedImages = 0;
  const canCanvas =
    typeof document !== 'undefined' &&
    (() => {
      try {
        return Boolean(document.createElement('canvas').getContext('2d'));
      } catch {
        return false;
      }
    })();

  for (let i = 0; i < mediaEntries.length; i += 1) {
    const item = mediaEntries[i];
    onProgress?.(i + 1, mediaEntries.length);

    if (!canCanvas) continue;
    const origBytes = await item.entry.async('uint8array');
    if (origBytes.byteLength < 15_000) continue;

    const mime =
      item.ext === 'png'
        ? 'image/png'
        : item.ext === 'webp'
          ? 'image/webp'
          : 'image/jpeg';

    try {
      const { img, cleanup } = await loadImageElementFromBytes(origBytes, mime);
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const scale = Math.min(1, options.maxImageDim / Math.max(natW, natH));
        const targetW = Math.max(1, Math.round(natW * scale));
        const targetH = Math.max(1, Math.round(natH * scale));

        // Keep original format per media filename so Word XML relationships stay 100% valid
        const targetMime = mime === 'image/png' ? 'image/png' : mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (targetMime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        try {
          const nextBytes = await canvasToEncodedBytes(canvas, targetMime, options.quality);
          if (nextBytes.byteLength < origBytes.byteLength * 0.94) {
            zip.file(item.path, nextBytes, { binary: true });
            compressedImages += 1;
          }
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
      } finally {
        cleanup();
      }
    } catch {
      // Leave original media file untouched if decoding fails
    }
  }

  onProgress?.(mediaEntries.length || 1, mediaEntries.length || 1);

  const docxBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  return {
    docxBytes,
    inputSize: file.size,
    outputSize: docxBytes.byteLength,
    compressedImages,
    totalImages: mediaEntries.length,
  };
}

export function triggerDocxDownload(bytes: Uint8Array, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.docx') ? filename : `${filename}.docx`;
  triggerFileDownload(
    bytes,
    safeName,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
}
