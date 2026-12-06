import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { compressPdfFile } from '../lib/pdfTools';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { ToolsPage } from '../pages/tools/ToolsPage';
import { ImageToPdfPage } from '../pages/tools/ImageToPdfPage';
import { PdfCompressorPage } from '../pages/tools/PdfCompressorPage';

describe('Student Tools Section', () => {
  it('displays Tools section in the Student sidebar and renders ToolsPage directory', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <SidebarProvider>
            <StudentLayout />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getAllByText('Tools').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: /Image to PDF/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: /PDF Compressor/i }).length).toBeGreaterThanOrEqual(1);

    render(
      <MemoryRouter>
        <ToolsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Student Tools' })).toBeInTheDocument();
    expect(screen.getByText('Image to PDF & Compressor')).toBeInTheDocument();
    expect(screen.getByText('PDF Size Compressor')).toBeInTheDocument();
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
    // Uncompressed save produces large uncompressed content/xref streams
    const rawBytes = await pdfDoc.save({ useObjectStreams: false });
    const file = new File([rawBytes.slice()], 'lecture-notes.pdf', {
      type: 'application/pdf',
    });

    const res = await compressPdfFile(file, 'balanced');
    expect(res.pageCount).toBe(3);
    expect(res.preservedVectors).toBe(true);
    expect(res.outputSize).toBeLessThan(res.inputSize);

    // Output remains valid PDF with selectable vector text intact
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
});
