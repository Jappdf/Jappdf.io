import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { LibraryPage } from '../pages/student/LibraryPage';
import { SubjectPage } from '../pages/student/SubjectPage';
import type { MaterialWithSubject, SubjectWithCount } from '../types/database';

const mockPublicLibrary = vi.hoisted(() => ({
  fetchActiveSubjects: vi.fn(),
  fetchSubjectWithMaterials: vi.fn(),
  fetchPreviousSemesterMaterials: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {},
  getSupabaseClient: vi.fn(),
}));

vi.mock('../services/publicLibrary', () => mockPublicLibrary);

const SUBJECTS: SubjectWithCount[] = [
  {
    id: 'subj-1',
    name: 'IoT Programming',
    slug: 'iot-programming',
    description: 'Protocols and embedded systems',
    is_active: true,
    sort_order: 1,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    published_count: 2,
  },
  {
    id: 'subj-2',
    name: 'Cloud Data Analytics',
    slug: 'cloud-data-analytics',
    description: 'Distributed processing',
    semester_type: 'previous',
    is_active: true,
    sort_order: 2,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    published_count: 0,
  },
];

const IOT_MATERIALS: MaterialWithSubject[] = [
  {
    id: 'mat-iot-1',
    title: 'MQTT Protocol Notes',
    subject_id: 'subj-1',
    category: 'notes',
    file_path: 'subjects/subj-1/mqtt.pdf',
    original_filename: 'mqtt.pdf',
    file_size: 2048,
    mime_type: 'application/pdf',
    status: 'published',
    published_at: '2026-12-05T10:00:00Z',
    uploaded_by: 'admin-1',
    updated_by: 'admin-1',
    created_at: '2026-12-05T10:00:00Z',
    updated_at: '2026-12-05T10:00:00Z',
    deleted_at: null,
    subject: { id: 'subj-1', name: 'IoT Programming', slug: 'iot-programming', is_active: true },
  },
  {
    id: 'mat-iot-2',
    title: 'End Sem Solutions 2025',
    subject_id: 'subj-1',
    category: 'answers',
    file_path: 'subjects/subj-1/solutions.pdf',
    original_filename: 'solutions.pdf',
    file_size: 4096,
    mime_type: 'application/pdf',
    status: 'published',
    published_at: '2026-12-04T10:00:00Z',
    uploaded_by: 'admin-1',
    updated_by: 'admin-1',
    created_at: '2026-12-04T10:00:00Z',
    updated_at: '2026-12-04T10:00:00Z',
    deleted_at: null,
    subject: { id: 'subj-1', name: 'IoT Programming', slug: 'iot-programming', is_active: true },
  },
  {
    id: 'mat-iot-3',
    title: 'Spring 2024 End Sem Answers',
    subject_id: 'subj-1',
    category: 'prev_answers',
    file_path: 'subjects/subj-1/prev-2024.pdf',
    original_filename: 'prev-2024.pdf',
    file_size: 3072,
    mime_type: 'application/pdf',
    status: 'published',
    published_at: '2026-12-03T10:00:00Z',
    uploaded_by: 'admin-1',
    updated_by: 'admin-1',
    created_at: '2026-12-03T10:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
    deleted_at: null,
    subject: { id: 'subj-1', name: 'IoT Programming', slug: 'iot-programming', is_active: true },
  },
];

describe('Sidebar Single Subjects Dropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPublicLibrary.fetchActiveSubjects.mockResolvedValue(SUBJECTS);
    mockPublicLibrary.fetchSubjectWithMaterials.mockImplementation(async (slug: string) => {
      if (slug === 'cloud-data-analytics') {
        return { subject: SUBJECTS[1], materials: [IOT_MATERIALS[2]] };
      }
      return { subject: SUBJECTS[0], materials: IOT_MATERIALS };
    });
    mockPublicLibrary.fetchPreviousSemesterMaterials.mockResolvedValue([IOT_MATERIALS[2]]);
  });

  it('hides subject list behind a single collapsible Subjects dropdown until clicked', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <SidebarProvider>
            <Routes>
              <Route element={<StudentLayout />}>
                <Route path="/" element={<div>Home View</div>} />
              </Route>
            </Routes>
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const ongoingLabels = await screen.findAllByText('Ongoing Semester');
    const subjectsButtons = await screen.findAllByRole('button', { name: /Subjects/i });
    const toolsLabels = screen.getAllByText('Tools');
    expect(
      ongoingLabels[0].compareDocumentPosition(subjectsButtons[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      subjectsButtons[0].compareDocumentPosition(toolsLabels[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(subjectsButtons[0]).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: /IoT Programming/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Cloud Data Analytics/i })).not.toBeInTheDocument();

    // Expand Subjects dropdown -> displays ongoing subjects inside guide rail + All 1 link
    fireEvent.click(subjectsButtons[0]);

    expect(subjectsButtons[0]).toHaveAttribute('aria-expanded', 'true');
    const iotLinks = await screen.findAllByRole('link', { name: /IoT Programming/i });
    expect(iotLinks[0]).toHaveAttribute('href', '/library/iot-programming');
    expect(screen.queryByRole('link', { name: /Cloud Data Analytics/i })).not.toBeInTheDocument();
    const allLinks = screen.getAllByRole('link', { name: /All 1/i });
    expect(allLinks[0]).toHaveAttribute('href', '/library');

    // Click again to collapse
    fireEvent.click(subjectsButtons[0]);
    expect(subjectsButtons[0]).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: /IoT Programming/i })).not.toBeInTheDocument();
  });

  it('hides Previous Sem Answers tab on ongoing subjects and shows it on previous semester subjects', async () => {
    const view1 = render(
      <MemoryRouter initialEntries={['/library/iot-programming?tab=answers']}>
        <Routes>
          <Route path="/library/:slug" element={<SubjectPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('End Sem Solutions 2025')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Previous Sem Answers/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Spring 2024 End Sem Answers')).not.toBeInTheDocument();
    view1.unmount();

    render(
      <MemoryRouter initialEntries={['/library/cloud-data-analytics?tab=prev_answers']}>
        <Routes>
          <Route path="/library/:slug" element={<SubjectPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Spring 2024 End Sem Answers')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Previous Sem Answers/i })).toBeInTheDocument();
  });

  it('expands Browse Library dropdown in sidebar and splits Ongoing vs Previous Semester Answers on LibraryPage', async () => {
    const view = render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <SidebarProvider>
            <Routes>
              <Route element={<StudentLayout />}>
                <Route path="/" element={<div>Home View</div>} />
                <Route path="/library" element={<LibraryPage />} />
              </Route>
            </Routes>
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const browseButtons = await screen.findAllByRole('button', { name: /Browse Library/i });
    expect(browseButtons[0]).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(browseButtons[0]);
    expect(browseButtons[0]).toHaveAttribute('aria-expanded', 'true');
    const ongoingLinks = screen.getAllByRole('link', { name: 'Ongoing Semester' });
    const prevLinks = screen.getAllByRole('link', { name: 'Previous Semester Answers' });
    expect(ongoingLinks[0]).toHaveAttribute('href', '/library');
    expect(prevLinks[0]).toHaveAttribute('href', '/library?tab=previous');
    view.unmount();

    // Ongoing tab shows ongoing subjects only
    const libView = render(
      <MemoryRouter initialEntries={['/library']}>
        <Routes>
          <Route path="/library" element={<LibraryPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'IoT Programming' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cloud Data Analytics' })).not.toBeInTheDocument();

    // Switch to Previous Semester Answers tab -> shows previous subject and past-sem PDF
    fireEvent.click(screen.getByRole('tab', { name: /Previous Semester Answers/i }));
    expect(await screen.findByRole('heading', { name: 'Cloud Data Analytics' })).toBeInTheDocument();
    expect(await screen.findByText('Spring 2024 End Sem Answers')).toBeInTheDocument();
    libView.unmount();
  });
});
