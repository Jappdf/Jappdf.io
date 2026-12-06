import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { PDFToolbar } from '../components/pdf/PDFToolbar';
import { SubjectRow } from '../components/SubjectRow';

describe('UI Components: Sidebar, Mobile Drawer, Theme, and PDFToolbar', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.style.overflow = '';
  });

  it('collapses and persists desktop sidebar preference and locks body scroll on mobile drawer open', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <SidebarProvider>
            <StudentLayout />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const collapseBtn = screen.getByRole('button', { name: 'Collapse sidebar' });
    fireEvent.click(collapseBtn);
    expect(window.localStorage.getItem('jappdf_sidebar_collapsed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();

    const openMobileBtn = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(openMobileBtn);
    expect(document.body.style.overflow).toBe('hidden');

    const closeMobileBtn = screen.getByRole('button', { name: 'Close navigation menu' });
    fireEvent.click(closeMobileBtn);
    expect(document.body.style.overflow).toBe('');
  });

  it('opens and closes QuickSearchModal via Ctrl+K shortcut and button', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <SidebarProvider>
            <StudentLayout />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: 'Quick search library' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Quick search library' })).not.toBeInTheDocument();

    expect(screen.getByTestId('snowfall-overlay')).toHaveAttribute('aria-hidden', 'true');

    const snowToggle = screen.getByRole('button', { name: /Snow On/i });
    fireEvent.click(snowToggle);
    expect(screen.getByRole('button', { name: /Snow Off/i })).toBeInTheDocument();
  });

  it('toggles light and dark theme and persists preference', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <SidebarProvider>
            <StudentLayout />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const themeButtons = screen.getAllByRole('button', { name: /switch to dark theme/i });
    fireEvent.click(themeButtons[0]);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('jappdf_theme')).toBe('dark');
  });

  it('renders PDFToolbar controls, navigates pages, and warns when PDF is scanned', () => {
    const onGoToPage = vi.fn();
    const onDownload = vi.fn();

    render(
      <MemoryRouter>
        <ThemeProvider>
          <PDFToolbar
            title="Linear Algebra Notes"
            backTo="/library/linear-algebra"
            backLabel="Back to Linear Algebra"
            currentPage={2}
            numPages={10}
            onGoToPage={onGoToPage}
            zoomPercent={100}
            fitMode="width"
            onZoomIn={vi.fn()}
            onZoomOut={vi.fn()}
            onFitWidth={vi.fn()}
            onFitPage={vi.fn()}
            isFullscreen={false}
            onToggleFullscreen={vi.fn()}
            searchQuery=""
            onSearchQueryChange={vi.fn()}
            searchMatchCount={0}
            activeMatchIndex={0}
            onNextMatch={vi.fn()}
            onPrevMatch={vi.fn()}
            isScannedPdf={true}
            searchingText={false}
            onDownload={onDownload}
            downloading={false}
          />
        </ThemeProvider>
      </MemoryRouter>
    );

    // Download should NOT auto-trigger on mount
    expect(onDownload).not.toHaveBeenCalled();

    const pageInput = screen.getByLabelText('Current page number');
    fireEvent.change(pageInput, { target: { value: '5' } });
    fireEvent.submit(pageInput.closest('form')!);
    expect(onGoToPage).toHaveBeenCalledWith(5);

    const searchBtn = screen.getByRole('button', { name: 'Search inside PDF' });
    fireEvent.click(searchBtn);
    expect(
      screen.getByText(/scanned image-only PDF\. Text search is unavailable/i)
    ).toBeInTheDocument();
  });

  it('omits fallback text when a subject has no description', () => {
    render(
      <MemoryRouter>
        <SubjectRow
          subject={{
            id: 'subj-empty-desc',
            name: 'Operating Systems',
            slug: 'operating-systems',
            description: '   ',
            is_active: true,
            sort_order: 1,
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
            published_count: 0,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Operating Systems' })).toBeInTheDocument();
    expect(screen.queryByText(/No description provided/i)).not.toBeInTheDocument();
  });
});
