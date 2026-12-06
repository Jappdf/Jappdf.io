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

export function categoryLabel(category: 'notes' | 'answers'): string {
  return category === 'notes' ? 'Notes' : 'Exam Answers';
}

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates file extension, MIME type, size, and PDF magic header (%PDF-).
 */
export async function validatePdfFile(file: File): Promise<PdfValidationResult> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pdf')) {
    return { valid: false, error: 'Only .pdf files are accepted.' };
  }

  if (file.type && file.type !== 'application/pdf' && file.type !== 'application/x-pdf') {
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
    return { valid: false, error: 'Unable to read the selected PDF file.' };
  }

  return { valid: true };
}
