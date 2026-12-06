import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { SubjectPage } from '../pages/student/SubjectPage';
import type { MaterialWithSubject, SubjectWithCount } from '../types/database';

const mockPublicLibrary = vi.hoisted(() => ({
  fetchActiveSubjects: vi.fn(),
  fetchSubjectWithMaterials: vi.fn(),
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
];

describe('Sidebar Subject Dropdowns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPublicLibrary.fetchActiveSubjects.mockResolvedValue(SUBJECTS);
    mockPublicLibrary.fetchSubjectWithMaterials.mockImplementation(async (slug: string) => {
      if (slug === 'iot-programming') {
        return { subject: SUBJECTS[0], materials: IOT_MATERIALS };
      }
      return { subject: SUBJECTS[1], materials: [] };
    });
  });

  it('expands subject dropdowns on click to show PDFs, category links, and All <count> links', async () => {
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

    const iotButtons = await screen.findAllByRole('button', { name: /IoT Programming/i });
    expect(iotButtons[0]).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('MQTT Protocol Notes')).not.toBeInTheDocument();

    // Expand IoT Programming -> fetches materials and renders PDF + All 2 links
    fireEvent.click(iotButtons[0]);

    expect(iotButtons[0]).toHaveAttribute('aria-expanded', 'true');
    const mqttLinks = await screen.findAllByRole('link', { name: 'MQTT Protocol Notes' });
    expect(mqttLinks[0]).toHaveAttribute('href', '/reader/mat-iot-1');
    const allTwoLinks = screen.getAllByRole('link', { name: /All 2/i });
    expect(allTwoLinks[0]).toHaveAttribute('href', '/library/iot-programming');
    expect(mockPublicLibrary.fetchSubjectWithMaterials).toHaveBeenCalledTimes(1);

    // Expand empty subject simultaneously -> shows Lecture Notes, Exam Answers, All 0 without extra fetch
    const cloudButtons = screen.getAllByRole('button', { name: /Cloud Data Analytics/i });
    fireEvent.click(cloudButtons[0]);

    expect(iotButtons[0]).toHaveAttribute('aria-expanded', 'true');
    expect(cloudButtons[0]).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('link', { name: 'Lecture Notes' })[0]).toHaveAttribute(
      'href',
      '/library/cloud-data-analytics?tab=notes'
    );
    expect(screen.getAllByRole('link', { name: 'Exam Answers' })[0]).toHaveAttribute(
      'href',
      '/library/cloud-data-analytics?tab=answers'
    );
    expect(screen.getAllByRole('link', { name: /All 0/i })[0]).toHaveAttribute(
      'href',
      '/library/cloud-data-analytics'
    );
    expect(mockPublicLibrary.fetchSubjectWithMaterials).toHaveBeenCalledTimes(1);

    // Clicking again collapses dropdown
    fireEvent.click(iotButtons[0]);
    await waitFor(() => {
      expect(iotButtons[0]).toHaveAttribute('aria-expanded', 'false');
    });
    expect(screen.queryByText('MQTT Protocol Notes')).not.toBeInTheDocument();
  });

  it('honors ?tab=answers query param on SubjectPage', async () => {
    render(
      <MemoryRouter initialEntries={['/library/iot-programming?tab=answers']}>
        <Routes>
          <Route path="/library/:slug" element={<SubjectPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('End Sem Solutions 2025')).toBeInTheDocument();
    expect(screen.queryByText('MQTT Protocol Notes')).not.toBeInTheDocument();
  });
});
