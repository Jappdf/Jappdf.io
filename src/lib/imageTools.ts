export type ExportImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type PhotoScanFilter = 'none' | 'grayscale' | 'document';

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export interface CompressedImageItemResult {
  id: string;
  inputName: string;
  outputName: string;
  inputSize: number;
  outputSize: number;
  width: number;
  height: number;
  mimeType: string;
  bytes: Uint8Array;
}

export interface PhotoEditSettings {
  rotationDeg: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  brightness: number; // 50 to 160 (%)
  contrast: number; // 50 to 180 (%)
  scanFilter: PhotoScanFilter;
  cropMarginPct: number; // 0 to 25 (%)
  cropTopPct: number; // 0 to 35
  cropBottomPct: number; // 0 to 35
  cropLeftPct: number; // 0 to 35
  cropRightPct: number; // 0 to 35
}

const ACCEPTED_IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|bmp)$/i;
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

export function validateImageFile(file: File): FileValidationResult {
  const isImageMime = file.type.startsWith('image/');
  const isImageExt = ACCEPTED_IMAGE_EXTENSIONS.test(file.name);
  if (!isImageMime && !isImageExt) {
    return { valid: false, error: `"${file.name}" is not a supported image file.` };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" appears to be empty.` };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 25 MB image limit.` };
  }
  return { valid: true };
}

export function loadImageFromUrl(url: string, label: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to decode image "${label}".`));
    img.src = url;
  });
}

export async function loadImageElement(
  file: File
): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(url, file.name);
    return { img, cleanup: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function loadImageElementFromBytes(
  bytes: Uint8Array,
  mimeType: string
): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  const blob = new Blob([bytes.slice()], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImageFromUrl(url, mimeType);
    return { img, cleanup: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export function canvasToEncodedBytes(
  canvas: HTMLCanvasElement,
  mimeType: ExportImageMime,
  quality: number
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode image output.'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      mimeType,
      mimeType === 'image/png' ? undefined : quality
    );
  });
}

export function extensionForMime(mimeType: ExportImageMime): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export function replaceFileExtension(filename: string, newExt: string): string {
  const cleanExt = newExt.replace(/^\./, '');
  if (/\.[^.]+$/.test(filename)) {
    return filename.replace(/\.[^.]+$/, `.${cleanExt}`);
  }
  return `${filename}.${cleanExt}`;
}

export async function drawSourceToJpegBytes(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxDim: number,
  quality: number
): Promise<{ jpgBytes: Uint8Array; width: number; height: number }> {
  const scale = Number.isFinite(maxDim) ? Math.min(1, maxDim / Math.max(srcW, srcH)) : 1;
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // White backdrop prevents transparent pixels turning black in JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);

  try {
    const jpgBytes = await canvasToEncodedBytes(canvas, 'image/jpeg', quality);
    return { jpgBytes, width: targetW, height: targetH };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function compressSingleImage(
  file: File,
  options: {
    quality: number;
    maxDimension: number | null;
    format: 'auto' | ExportImageMime;
  }
): Promise<CompressedImageItemResult> {
  const check = validateImageFile(file);
  if (!check.valid) throw new Error(check.error ?? 'Invalid image file.');

  const targetMime: ExportImageMime =
    options.format === 'auto'
      ? file.type === 'image/png'
        ? 'image/png'
        : file.type === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg'
      : options.format;

  const { img, cleanup } = await loadImageElement(file);
  try {
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    const scale =
      options.maxDimension && options.maxDimension > 0
        ? Math.min(1, options.maxDimension / Math.max(natW, natH))
        : 1;
    const targetW = Math.max(1, Math.round(natW * scale));
    const targetH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    try {
      const bytes = await canvasToEncodedBytes(canvas, targetMime, options.quality);
      const ext = extensionForMime(targetMime);
      const baseName = replaceFileExtension(file.name, ext);
      const outputName = baseName.replace(new RegExp(`\\.${ext}$`, 'i'), `-compressed.${ext}`);
      return {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        inputName: file.name,
        outputName,
        inputSize: file.size,
        outputSize: bytes.byteLength,
        width: targetW,
        height: targetH,
        mimeType: targetMime,
        bytes,
      };
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    cleanup();
  }
}

export async function convertSingleImage(
  file: File,
  targetMime: ExportImageMime,
  quality: number
): Promise<CompressedImageItemResult> {
  const check = validateImageFile(file);
  if (!check.valid) throw new Error(check.error ?? 'Invalid image file.');

  const { img, cleanup } = await loadImageElement(file);
  try {
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    try {
      const bytes = await canvasToEncodedBytes(canvas, targetMime, quality);
      const ext = extensionForMime(targetMime);
      return {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        inputName: file.name,
        outputName: replaceFileExtension(file.name, ext),
        inputSize: file.size,
        outputSize: bytes.byteLength,
        width,
        height,
        mimeType: targetMime,
        bytes,
      };
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    cleanup();
  }
}

/**
 * Renders photo crop/rotate/flip/tone adjustments onto a target canvas.
 * Shared identically by live preview rendering and full-resolution file export.
 */
export function renderPhotoEditsToCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  edits: PhotoEditSettings,
  maxPreviewDim?: number
): { width: number; height: number } {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  const leftPct = Math.min(35, edits.cropLeftPct + edits.cropMarginPct);
  const rightPct = Math.min(35, edits.cropRightPct + edits.cropMarginPct);
  const topPct = Math.min(35, edits.cropTopPct + edits.cropMarginPct);
  const bottomPct = Math.min(35, edits.cropBottomPct + edits.cropMarginPct);

  const sx = Math.round((natW * leftPct) / 100);
  const sy = Math.round((natH * topPct) / 100);
  const sw = Math.max(10, Math.round(natW * (1 - (leftPct + rightPct) / 100)));
  const sh = Math.max(10, Math.round(natH * (1 - (topPct + bottomPct) / 100)));

  const quarterTurn = edits.rotationDeg === 90 || edits.rotationDeg === 270;
  const orientedW = quarterTurn ? sh : sw;
  const orientedH = quarterTurn ? sw : sh;

  const scale =
    maxPreviewDim && maxPreviewDim > 0
      ? Math.min(1, maxPreviewDim / Math.max(orientedW, orientedH))
      : 1;

  const outW = Math.max(1, Math.round(orientedW * scale));
  const outH = Math.max(1, Math.round(orientedH * scale));
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);

  const brightnessFactor =
    edits.scanFilter === 'document' ? Math.round(edits.brightness * 1.08) : edits.brightness;
  const contrastFactor =
    edits.scanFilter === 'document' ? Math.round(edits.contrast * 1.35) : edits.contrast;
  const grayscaleFilter = edits.scanFilter === 'none' ? '' : 'grayscale(100%) ';
  ctx.filter = `${grayscaleFilter}brightness(${brightnessFactor}%) contrast(${contrastFactor}%)`;

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((edits.rotationDeg * Math.PI) / 180);
  ctx.scale(edits.flipH ? -1 : 1, edits.flipV ? -1 : 1);

  const drawW = Math.round(sw * scale);
  const drawH = Math.round(sh * scale);
  ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  ctx.filter = 'none';

  return { width: outW, height: outH };
}

export async function exportEditedPhoto(
  file: File,
  edits: PhotoEditSettings,
  targetMime: ExportImageMime,
  quality: number
): Promise<{ bytes: Uint8Array; width: number; height: number; filename: string }> {
  const { img, cleanup } = await loadImageElement(file);
  const canvas = document.createElement('canvas');
  try {
    const { width, height } = renderPhotoEditsToCanvas(img, canvas, edits);
    const bytes = await canvasToEncodedBytes(canvas, targetMime, quality);
    const ext = extensionForMime(targetMime);
    const base = replaceFileExtension(file.name, ext);
    const filename = base.replace(new RegExp(`\\.${ext}$`, 'i'), `-edited.${ext}`);
    return { bytes, width, height, filename };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    cleanup();
  }
}

export function triggerFileDownload(
  bytes: Uint8Array,
  filename: string,
  mimeType = 'application/pdf'
): void {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
