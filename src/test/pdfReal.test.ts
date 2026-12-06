import { describe, expect, it } from 'vitest';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildTestPdfBytes } from './testPdfHelper';
import { validatePdfFile } from '../lib/format';

describe('Real PDF.js Parsing, Multi-Page Text Search & Scanned PDF Detection', () => {
  it('parses a multi-page PDF, extracts selectable text per page, and validates its file bytes', async () => {
    const bytes = buildTestPdfBytes([
      'Calculus Lecture Notes: Derivatives and Limits',
      'Exam Answers: Definite Integral Solutions',
    ]);

    const file = new File([bytes.buffer as ArrayBuffer], 'calculus-notes.pdf', {
      type: 'application/pdf',
    });
    expect(await validatePdfFile(file)).toEqual({ valid: true });

    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    const doc = await loadingTask.promise;

    try {
      expect(doc.numPages).toBe(2);

      const page1 = await doc.getPage(1);
      const text1 = await page1.getTextContent();
      const str1 = text1.items.map((it) => ('str' in it ? it.str : '')).join(' ');
      expect(str1).toContain('Derivatives');

      const page2 = await doc.getPage(2);
      const text2 = await page2.getTextContent();
      const str2 = text2.items.map((it) => ('str' in it ? it.str : '')).join(' ');
      expect(str2).toContain('Integral');
    } finally {
      await doc.cleanup();
      await loadingTask.destroy();
    }
  });

  it('detects image/vector-only PDFs with zero selectable text', async () => {
    const scannedBytes = buildTestPdfBytes(['', '']);
    const loadingTask = pdfjsLib.getDocument({ data: scannedBytes });
    const doc = await loadingTask.promise;

    try {
      let totalChars = 0;
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const text = await page.getTextContent();
        for (const item of text.items) {
          if ('str' in item) totalChars += item.str.trim().length;
        }
      }
      expect(totalChars).toBe(0);
    } finally {
      await doc.cleanup();
      await loadingTask.destroy();
    }
  });
});
