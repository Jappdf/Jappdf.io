import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { HomePage } from '../pages/student/HomePage';
import { CategoryTabs } from '../components/CategoryTabs';

// Mock AuthContext for RBAC tests
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    admin: {
      userId: 'user-admin-1',
      email: 'admin@example.edu',
      displayName: 'Regular Admin',
      role: 'ADMIN',
      isActive: true,
    },
    loading: false,
    isConfigured: true,
    authError: null,
    session: { user: { id: 'user-admin-1' } },
    signOut: vi.fn(),
    refreshAdmin: vi.fn(),
  }),
}));

import { AdministratorsPage } from '../pages/admin/AdministratorsPage';
import { SettingsPage } from '../pages/admin/SettingsPage';

describe('Role-based access control & Student Portal pages', () => {
  it('blocks ADMIN users from OWNER-only Administrators and Settings pages', () => {
    render(
      <MemoryRouter>
        <AdministratorsPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/OWNER Permission Required/i)).toBeInTheDocument();

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    );
    expect(screen.getAllByText(/OWNER Permission Required/i).length).toBeGreaterThanOrEqual(2);
  });

  it('renders Student HomePage hero copy, search placeholder, action links, and How to Use without admin slogan', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <SidebarProvider>
            <HomePage />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('YOUR STUDY MATERIALS, ALL IN ONE PLACE')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Everything you need to prepare, all in one place.',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Find your notes. Explore exam answers. Learn at your own pace.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Browse academic materials by subject, read PDFs directly in your browser, and download them whenever you need. No student account required.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Search notes, exam answers or subjects...')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse Library' })).toHaveAttribute(
      'href',
      '/library'
    );
    expect(screen.getByRole('link', { name: 'Explore Subjects' })).toHaveAttribute(
      'href',
      '/#browse-subjects'
    );
    expect(screen.getByText('Library Overview')).toBeInTheDocument();
    expect(screen.getByText('Previous Sem Answers')).toBeInTheDocument();
    expect(screen.queryByText('Active Subjects')).not.toBeInTheDocument();
    expect(screen.queryByText('Published PDFs')).not.toBeInTheDocument();
    expect(screen.queryByText(/Upload once\. Publish once\./i)).not.toBeInTheDocument();
    expect(screen.getByText(/How to Use jappdf/i)).toBeInTheDocument();
  });

  it('renders only Notes and Exam Answers tabs by default, and Previous Sem Answers when enabled', () => {
    const view1 = render(
      <CategoryTabs active="notes" onChange={vi.fn()} notesCount={3} answersCount={2} />
    );
    expect(screen.getByRole('tab', { name: /Notes \(3\)/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Exam Answers \(2\)/i })).toHaveAttribute(
      'aria-selected',
      'false'
    );
    expect(screen.queryByRole('tab', { name: /Previous Sem Answers/i })).not.toBeInTheDocument();
    view1.unmount();

    render(
      <CategoryTabs
        active="prev_answers"
        onChange={vi.fn()}
        notesCount={3}
        answersCount={2}
        prevAnswersCount={4}
        showPrevAnswers
      />
    );
    expect(screen.getByRole('tab', { name: /Previous Sem Answers \(4\)/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });
});
