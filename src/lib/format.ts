export const MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes <= 0) {
    return '—';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const decimals = unitIndex === 0 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export const MATERIAL_CATEGORY_OPTIONS = [
  { value: 'notes', label: 'Notes' },
  { value: 'answers', label: 'Exam Answers' },
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  notes: 'Notes',
  answers: 'Exam Answers',
  prev_answers: 'Previous Sem Answers',
};

const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  notes: 'bg-accent-soft text-accent',
  answers: 'bg-ice-soft text-ice-text',
  prev_answers: 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
};

const CATEGORY_ICON_BOX_CLASSES: Record<string, string> = {
  notes: 'border-accent/20 bg-accent-soft text-accent',
  answers: 'border-ice-text/20 bg-ice-soft text-ice-text',
  prev_answers: 'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300',
};

export function categoryLabel(category: 'notes' | 'answers' | 'prev_answers'): string {
  return CATEGORY_LABELS[category] ?? 'Exam Answers';
}

export function categoryBadgeClass(category: 'notes' | 'answers' | 'prev_answers'): string {
  return CATEGORY_BADGE_CLASSES[category] ?? CATEGORY_BADGE_CLASSES.answers;
}

export function categoryIconBoxClass(category: 'notes' | 'answers' | 'prev_answers'): string {
  return CATEGORY_ICON_BOX_CLASSES[category] ?? CATEGORY_ICON_BOX_CLASSES.answers;
}

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
}

const ACCEPTED_PDF_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'applications/vnd.pdf',
  'text/pdf',
  'text/x-pdf',
  // Mobile Android/iOS document providers (Drive, WhatsApp, Files) often report generic binary types
  'application/octet-stream',
  'binary/octet-stream',
  'application/binary',
  'application/x-download',
  'application/force-download',
]);

/**
 * Validates extension, MIME type, size, and PDF magic header (%PDF-).
 * Tolerates mobile document pickers that supply generic binary MIME types or extensionless names.
 */
export async function validatePdfFile(file: File): Promise<PdfValidationResult> {
  const lowerName = file.name.trim().toLowerCase();
  const lastDot = lowerName.lastIndexOf('.');
  const hasExtension = lastDot !== -1 && lastDot < lowerName.length - 1;
  if (hasExtension && !lowerName.endsWith('.pdf')) {
    return { valid: false, error: 'Only .pdf files are accepted.' };
  }

  const normalizedMime = (file.type || '').split(';')[0].trim().toLowerCase();
  if (normalizedMime && !ACCEPTED_PDF_MIME_TYPES.has(normalizedMime)) {
    return { valid: false, error: 'Selected file does not have a valid PDF MIME type.' };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'The selected PDF file is empty.' };
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the ${formatBytes(MAX_PDF_SIZE_BYTES)} upload limit.`,
    };
  }

  try {
    const headerBuffer = await file.slice(0, 5).arrayBuffer();
    const headerBytes = new Uint8Array(headerBuffer);
    const header = String.fromCharCode(...headerBytes);
    if (header !== '%PDF-') {
      return {
        valid: false,
        error: 'The file is not a valid PDF document (missing %PDF- signature).',
      };
    }
  } catch {
    return {
      valid: false,
      error:
        'Unable to read the selected PDF file. If it is in cloud storage, download it to your device first.',
    };
  }

  return { valid: true };
}
