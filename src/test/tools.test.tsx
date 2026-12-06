import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  compressPdfFile,
  mergePdfFiles,
  saveEditedPdfPages,
} from '../lib/pdfTools';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { ToolsPage } from '../pages/tools/ToolsPage';
import { ImageToPdfPage } from '../pages/tools/ImageToPdfPage';
import { PdfCompressorPage } from '../pages/tools/PdfCompressorPage';

describe('Student Tools Suite', () => {
  it('displays grouped Images & PDF tool accordions in sidebar and numbered directory on ToolsPage', () => {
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
    expect(imagesGroupBtns[0]).toHaveAttribute('aria-expanded', 'false');
    expect(pdfGroupBtns[0]).toHaveAttribute('aria-expanded', 'false');

    // Expand both sidebar tool categories simultaneously
    fireEvent.click(imagesGroupBtns[0]);
    fireEvent.click(pdfGroupBtns[0]);

    expect(imagesGroupBtns[0]).toHaveAttribute('aria-expanded', 'true');
    expect(pdfGroupBtns[0]).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('link', { name: 'Photo Editor' })[0]).toHaveAttribute(
      'href',
      '/tools/photo-editor'
    );
    expect(screen.getAllByRole('link', { name: 'Image Compressor' })[0]).toHaveAttribute(
      'href',
      '/tools/image-compressor'
    );
    expect(screen.getAllByRole('link', { name: 'Image Converter' })[0]).toHaveAttribute(
      'href',
      '/tools/image-converter'
    );
    expect(screen.getAllByRole('link', { name: 'Merge PDF' })[0]).toHaveAttribute(
      'href',
      '/tools/merge-pdf'
    );
    expect(screen.getAllByRole('link', { name: 'PDF Editor' })[0]).toHaveAttribute(
      'href',
      '/tools/pdf-editor'
    );
    expect(screen.getAllByRole('link', { name: 'Compress PDF' })[0]).toHaveAttribute(
      'href',
      '/tools/pdf-compressor'
    );
    expect(screen.getAllByRole('link', { name: 'Image to PDF' })[0]).toHaveAttribute(
      'href',
      '/tools/image-to-pdf'
    );
    layoutView.unmount();

    // ToolsPage displays numbered tools & filters by category
    render(
      <MemoryRouter initialEntries={['/tools']}>
        <ToolsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Student Tools' })).toBeInTheDocument();
    expect(screen.getAllByText('Photo Editor').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Merge PDF').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /Images/i }));
    expect(screen.queryByRole('heading', { name: 'Merge PDF' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Image Converter').length).toBeGreaterThanOrEqual(1);
  });

  it('rejects invalid non-image files on ImageToPdfPage and invalid PDFs on PdfCompressorPage', async () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    });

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
});
