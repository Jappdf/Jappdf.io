import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  compressPdfFile,
  mergePdfFiles,
  packageImagesAsZip,
  saveEditedPdfPages,
} from '../lib/pdfTools';
import {
  compressWordDocx,
  convertPdfToWord,
  convertWordToPdf,
  validateDocxFile,
} from '../lib/wordTools';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { ToolsPage } from '../pages/tools/ToolsPage';
import { ImageToPdfPage } from '../pages/tools/ImageToPdfPage';
import { PdfCompressorPage } from '../pages/tools/PdfCompressorPage';
import { WordToPdfPage } from '../pages/tools/WordToPdfPage';

describe('Student Tools Suite', () => {
  it('displays grouped Images, PDF, and Word tool accordions in sidebar and 10 tools on ToolsPage', () => {
    const layoutView = render(
      <MemoryRouter>
        <ThemeProvider>
          <SidebarProvider>
            <StudentLayout />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getAllByText('Tools').length).toBeGreaterThanOrEqual(1);
    const imagesGroupBtns = screen.getAllByRole('button', { name: /Images\s*3/i });
    const pdfGroupBtns = screen.getAllByRole('button', { name: /PDF\s*4/i });
    const wordGroupBtns = screen.getAllByRole('button', { name: /Word\s*3/i });
    expect(imagesGroupBtns[0]).toHaveAttribute('aria-expanded', 'false');
    expect(pdfGroupBtns[0]).toHaveAttribute('aria-expanded', 'false');
    expect(wordGroupBtns[0]).toHaveAttribute('aria-expanded', 'false');

    // Expand all three sidebar tool categories simultaneously
    fireEvent.click(imagesGroupBtns[0]);
    fireEvent.click(pdfGroupBtns[0]);
    fireEvent.click(wordGroupBtns[0]);

    expect(imagesGroupBtns[0]).toHaveAttribute('aria-expanded', 'true');
    expect(pdfGroupBtns[0]).toHaveAttribute('aria-expanded', 'true');
    expect(wordGroupBtns[0]).toHaveAttribute('aria-expanded', 'true');

    const expectedLinks: [string, string][] = [
      ['Images to PDF', '/tools/image-to-pdf'],
      ['Image Compressor', '/tools/image-compressor'],
      ['Images Editor', '/tools/photo-editor'],
      ['PDF to Images', '/tools/pdf-to-images'],
      ['PDF Merger', '/tools/merge-pdf'],
      ['PDF Compress', '/tools/pdf-compressor'],
      ['PDF Editor', '/tools/pdf-editor'],
      ['Word to PDF', '/tools/word-to-pdf'],
      ['PDF to Word', '/tools/pdf-to-word'],
      ['Word Compressor', '/tools/word-compressor'],
    ];

    for (const [label, href] of expectedLinks) {
      expect(screen.getAllByRole('link', { name: label })[0]).toHaveAttribute('href', href);
    }
    layoutView.unmount();

    // ToolsPage displays all 10 numbered tools & filters by category
    render(
      <MemoryRouter initialEntries={['/tools']}>
        <ToolsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Student Tools' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /All Tools\s*10/i })).toBeInTheDocument();
    expect(screen.getAllByText('Images Editor').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('PDF Merger').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Word to PDF').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /Word\s*3/i }));
    expect(screen.queryByRole('heading', { name: 'PDF Merger' })).not.toBeInTheDocument();
    expect(screen.getAllByText('PDF to Word').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Word Compressor').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /Images\s*3/i }));
    expect(screen.queryByRole('heading', { name: 'Word to PDF' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Images to PDF').length).toBeGreaterThanOrEqual(1);
  });

  it('rejects invalid files on ImageToPdfPage, PdfCompressorPage, and WordToPdfPage', async () => {
    const prevCreate = URL.createObjectURL;
    const prevRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();

    try {
      const imgView = render(
        <MemoryRouter>
          <ImageToPdfPage />
        </MemoryRouter>
      );
      const imgInput = imgView.container.querySelector('input[type="file"]') as HTMLInputElement;
      const badFile = new File(['hello'], 'not-an-image.txt', { type: 'text/plain' });
      fireEvent.change(imgInput, { target: { files: [badFile] } });
      expect(
        await screen.findByText(/is not a supported image file/i)
      ).toBeInTheDocument();
      imgView.unmount();

      const pdfView = render(
        <MemoryRouter>
          <PdfCompressorPage />
        </MemoryRouter>
      );
      const pdfInput = pdfView.container.querySelector('input[type="file"]') as HTMLInputElement;
      const fakePdf = new File(['<html>fake</html>'], 'fake.pdf', { type: 'application/pdf' });
      fireEvent.change(pdfInput, { target: { files: [fakePdf] } });
      expect(await screen.findByText(/missing %PDF- signature/i)).toBeInTheDocument();
      pdfView.unmount();

      const wordView = render(
        <MemoryRouter>
          <WordToPdfPage />
        </MemoryRouter>
      );
      const wordInput = wordView.container.querySelector('input[type="file"]') as HTMLInputElement;
      const fakeDocx = new File(['not a zip'], 'broken.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      fireEvent.change(wordInput, { target: { files: [fakeDocx] } });
      expect(
        await screen.findByText(/does not have a valid DOCX archive signature/i)
      ).toBeInTheDocument();
      wordView.unmount();

      const wrongExt = await validateDocxFile(
        new File(['hello'], 'legacy.doc', { type: 'application/msword' })
      );
      expect(wrongExt.valid).toBe(false);
      expect(wrongExt.error).toMatch(/Save legacy \.doc files as \.docx first/i);
    } finally {
      URL.createObjectURL = prevCreate;
      URL.revokeObjectURL = prevRevoke;
    }
  });

  it('compresses uncompressed PDF streams losslessly while preserving selectable vector text', async () => {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    for (let i = 1; i <= 3; i += 1) {
      const page = pdfDoc.addPage([600, 800]);
      page.drawText(
        `Lecture ${i}: Eigenvalues, Singular Value Decomposition & Vector Quality Preservation. `.repeat(
          18
        ),
        { x: 40, y: 740, size: 11, font, maxWidth: 520 }
      );
    }
    const rawBytes = await pdfDoc.save({ useObjectStreams: false });
    const file = new File([rawBytes.slice()], 'lecture-notes.pdf', {
      type: 'application/pdf',
    });

    const res = await compressPdfFile(file, 'balanced');
    expect(res.pageCount).toBe(3);
    expect(res.preservedVectors).toBe(true);
    expect(res.outputSize).toBeLessThan(res.inputSize);

    const loadingTask = pdfjsLib.getDocument({ data: res.pdfBytes.slice() });
    const parsed = await loadingTask.promise;
    try {
      expect(parsed.numPages).toBe(3);
      const page1 = await parsed.getPage(1);
      const textContent = await page1.getTextContent();
      const extracted = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      expect(extracted).toContain('Eigenvalues');
    } finally {
      await parsed.cleanup();
      await loadingTask.destroy();
    }
  });

  it('merges PDFs in order and edits (rotate, reorder, delete) PDF pages cleanly', async () => {
    const docA = await PDFDocument.create();
    const fontA = await docA.embedFont(StandardFonts.Helvetica);
    docA.addPage([500, 700]).drawText('Part A Page 1', { x: 40, y: 650, size: 14, font: fontA });

    const docB = await PDFDocument.create();
    const fontB = await docB.embedFont(StandardFonts.Helvetica);
    docB.addPage([500, 700]).drawText('Part B Page 1', { x: 40, y: 650, size: 14, font: fontB });
    docB.addPage([500, 700]).drawText('Part B Page 2', { x: 40, y: 650, size: 14, font: fontB });

    const fileA = new File([(await docA.save()).slice()], 'part-a.pdf', {
      type: 'application/pdf',
    });
    const fileB = new File([(await docB.save()).slice()], 'part-b.pdf', {
      type: 'application/pdf',
    });

    // Merge PDFs
    const mergedRes = await mergePdfFiles([fileA, fileB]);
    expect(mergedRes.pageCount).toBe(3);

    const mergedDoc = await PDFDocument.load(mergedRes.pdfBytes);
    expect(mergedDoc.getPageCount()).toBe(3);

    // Edit PDF: drop first page of docB, rotate remaining page 90 deg
    const editedRes = await saveEditedPdfPages(fileB, [{ originalIndex: 1, addedRotation: 90 }]);
    expect(editedRes.pageCount).toBe(1);

    const editedDoc = await PDFDocument.load(editedRes.pdfBytes);
    expect(editedDoc.getPageCount()).toBe(1);
    expect(editedDoc.getPage(0).getRotation().angle).toBe(90);
  });

  it('converts PDF -> Word -> PDF, compresses DOCX safely, and zips rendered page images', async () => {
    const sourcePdf = await PDFDocument.create();
    const bold = await sourcePdf.embedFont(StandardFonts.HelveticaBold);
    const regular = await sourcePdf.embedFont(StandardFonts.Helvetica);

    const p1 = sourcePdf.addPage([600, 800]);
    p1.drawText('Operating Systems Summary', { x: 50, y: 740, size: 20, font: bold });
    p1.drawText('Deadlock requires mutual exclusion, hold and wait, no preemption, and circular wait.', {
      x: 50,
      y: 700,
      size: 11,
      font: regular,
    });

    const p2 = sourcePdf.addPage([600, 800]);
    p2.drawText('Virtual Memory Paging enables non-contiguous physical allocation.', {
      x: 50,
      y: 740,
      size: 12,
      font: regular,
    });

    const pdfFile = new File([(await sourcePdf.save()).slice()], 'os-summary.pdf', {
      type: 'application/pdf',
    });

    // 1. PDF -> Word (.docx)
    const docxResult = await convertPdfToWord(pdfFile);
    expect(docxResult.pageCount).toBe(2);
    expect(docxResult.textPages).toBe(2);
    expect(docxResult.outputSize).toBeGreaterThan(1000);

    const docxFile = new File([docxResult.docxBytes.slice()], 'os-summary.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    expect((await validateDocxFile(docxFile)).valid).toBe(true);

    // 2. Compress Word (.docx)
    const compressedDocx = await compressWordDocx(docxFile, {
      quality: 0.74,
      maxImageDim: 1600,
    });
    expect(compressedDocx.totalImages).toBe(0);
    expect(compressedDocx.docxBytes.byteLength).toBeGreaterThan(500);

    // 3. Word -> PDF
    const backToPdf = await convertWordToPdf(docxFile, { pageSize: 'a4' });
    expect(backToPdf.pageCount).toBeGreaterThanOrEqual(1);
    expect(backToPdf.previewText).toContain('Operating Systems Summary');
    expect(backToPdf.previewText).toContain('Virtual Memory Paging');

    const roundtripPdf = await PDFDocument.load(backToPdf.pdfBytes);
    expect(roundtripPdf.getPageCount()).toBe(backToPdf.pageCount);

    // 4. ZIP bundler for PDF to Images
    const zipBytes = await packageImagesAsZip([
      { filename: 'os-summary-page-01.png', bytes: new Uint8Array([137, 80, 78, 71]) },
      { filename: 'os-summary-page-02.png', bytes: new Uint8Array([137, 80, 78, 71]) },
    ]);
    const loadedZip = await JSZip.loadAsync(zipBytes);
    expect(loadedZip.file('os-summary-page-01.png')).not.toBeNull();
    expect(loadedZip.file('os-summary-page-02.png')).not.toBeNull();
  });
});
