import * as pdfjsLib from 'pdfjs-dist';

let workerConfigured = false;

export function ensurePdfWorkerConfigured(): typeof pdfjsLib {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    workerConfigured = true;
  }
  return pdfjsLib;
}
