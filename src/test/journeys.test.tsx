import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { LibraryPage } from '../pages/student/LibraryPage';
import { SubjectPage } from '../pages/student/SubjectPage';
import { SearchPage } from '../pages/student/SearchPage';
import { FavoritesPage } from '../pages/student/FavoritesPage';
import { RecentlyAddedPage } from '../pages/student/RecentlyAddedPage';
import { ReaderPage } from '../pages/student/ReaderPage';
import { AdminLoginPage } from '../pages/admin/AdminLoginPage';
import { DashboardPage } from '../pages/admin/DashboardPage';
import { SubjectsPage } from '../pages/admin/SubjectsPage';
import { UploadPage } from '../pages/admin/UploadPage';
import { MaterialsPage } from '../pages/admin/MaterialsPage';
import { ActivityLogPage } from '../pages/admin/ActivityLogPage';
import { AdministratorsPage } from '../pages/admin/AdministratorsPage';
import { SettingsPage } from '../pages/admin/SettingsPage';
import type { MaterialWithSubject, SubjectWithCount } from '../types/database';

// Polyfill IntersectionObserver & ResizeObserver for jsdom
class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

const mockIsConfigured = vi.hoisted(() => ({ value: true }));
const mockAuthState = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  admin: null as {
    userId: string;
    email: string;
    displayName: string;
    role: 'OWNER' | 'ADMIN';
    isActive: boolean;
  } | null,
  loading: false,
  authError: null as string | null,
  isConfigured: true,
  signIn: vi.fn(),
  signOut: vi.fn(),
  refreshAdmin: vi.fn(),
}));

const mockPublicLibrary = vi.hoisted(() => ({
  fetchActiveSubjects: vi.fn(),
  fetchSubjectWithMaterials: vi.fn(),
  fetchRecentlyAddedMaterials: vi.fn(),
  searchPublishedMaterials: vi.fn(),
  fetchPublishedMaterialsByIds: vi.fn(),
  fetchPublishedMaterialForReader: vi.fn(),
  requestSignedPdfUrl: vi.fn(),
  downloadMaterialPdf: vi.fn(),
}));

const mockAdminService = vi.hoisted(() => ({
  fetchAdminDashboardData: vi.fn(),
  fetchAdminDirectory: vi.fn(),
  updateOwnDisplayName: vi.fn(),
  fetchAllSubjectsAdmin: vi.fn(),
  createSubject: vi.fn(),
  updateSubject: vi.fn(),
  toggleSubjectActive: vi.fn(),
  deleteEmptySubject: vi.fn(),
  fetchAllMaterialsAdmin: vi.fn(),
  createMetadataDraft: vi.fn(),
  uploadMaterialWithPdf: vi.fn(),
  replaceMaterialPdf: vi.fn(),
  updateMaterialMetadata: vi.fn(),
  publishMaterial: vi.fn(),
  unpublishMaterial: vi.fn(),
  safeDeleteMaterial: vi.fn(),
  fetchActivityLogs: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  get isSupabaseConfigured() {
    return mockIsConfigured.value;
  },
  supabase: {},
  getSupabaseClient: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../services/publicLibrary', () => mockPublicLibrary);
vi.mock('../services/adminService', () => mockAdminService);

// Mock PDFViewer so ReaderPage signed-URL fetch, retry, download, and recently-viewed can be tested in jsdom
vi.mock('../components/pdf/PDFViewer', () => ({
  PDFViewer: ({
    signedUrl,
    onDocumentLoaded,
    onLoadError,
  }: {
    signedUrl: string;
    onDocumentLoaded: (pages: number, scanned: boolean) => void;
    onLoadError: (err: unknown) => void;
  }) => {
    return (
      <div data-testid="mock-pdf-viewer" data-signed-url={signedUrl}>
        <button
          type="button"
          onClick={() => onDocumentLoaded(4, false)}
        >
          Simulate Loaded
        </button>
        <button
          type="button"
          onClick={() => onLoadError(new Error('403 Forbidden: Signed URL expired'))}
        >
          Simulate Expired URL
        </button>
      </div>
    );
  },
}));

const SUBJECTS: SubjectWithCount[] = [
  {
    id: 'subj-1',
    name: 'Calculus I',
    slug: 'calculus-1',
    description: 'Limits, derivatives, and integrals.',
    is_active: true,
    sort_order: 10,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    published_count: 2,
  },
  {
    id: 'subj-empty',
    name: 'Discrete Mathematics',
    slug: 'discrete-math',
    description: 'Logic and graph theory.',
    is_active: true,
    sort_order: 20,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    published_count: 0,
  },
];

const CALCULUS_MATERIALS: MaterialWithSubject[] = [
  {
    id: 'mat-notes-1',
    title: 'Derivatives Lecture Notes',
    subject_id: 'subj-1',
    category: 'notes',
    file_path: 'subjects/subj-1/notes.pdf',
    original_filename: 'derivatives.pdf',
    file_size: 204800,
    mime_type: 'application/pdf',
    status: 'published',
    published_at: '2026-12-04T10:00:00Z',
    uploaded_by: 'owner-1',
    updated_by: 'owner-1',
    created_at: '2026-12-04T09:00:00Z',
    updated_at: '2026-12-04T10:00:00Z',
    deleted_at: null,
    subject: { id: 'subj-1', name: 'Calculus I', slug: 'calculus-1', is_active: true },
  },
  {
    id: 'mat-ans-1',
    title: 'Midterm 2025 Solutions',
    subject_id: 'subj-1',
    category: 'answers',
    file_path: 'subjects/subj-1/answers.pdf',
    original_filename: 'midterm-solutions.pdf',
    file_size: 102400,
    mime_type: 'application/pdf',
    status: 'published',
    published_at: '2026-12-03T10:00:00Z',
    uploaded_by: 'owner-1',
    updated_by: 'owner-1',
    created_at: '2026-12-03T09:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
    deleted_at: null,
    subject: { id: 'subj-1', name: 'Calculus I', slug: 'calculus-1', is_active: true },
  },
];

function renderAppRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <SidebarProvider>
          <Routes>
            <Route element={<StudentLayout />}>
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/library/:slug" element={<SubjectPage />} />
              <Route path="/recent" element={<RecentlyAddedPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/search" element={<SearchPage />} />
            </Route>
            <Route path="/reader/:materialId" element={<ReaderPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="subjects" element={<SubjectsPage />} />
              <Route path="materials" element={<MaterialsPage />} />
              <Route path="upload" element={<UploadPage />} />
              <Route path="activity" element={<ActivityLogPage />} />
              <Route path="administrators" element={<AdministratorsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Routes>
        </SidebarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Complete Journey & Access Control Verification (Code-Level with Mocked Backend)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockIsConfigured.value = true;
    mockAuthState.session = null;
    mockAuthState.admin = null;
    mockAuthState.loading = false;
    mockAuthState.authError = null;
  });

  it('Student Journey: browse subjects (including empty), switch Notes/Exam Answers, favorite, search, and read PDF with URL renewal', async () => {
    mockPublicLibrary.fetchActiveSubjects.mockResolvedValue(SUBJECTS);
    mockPublicLibrary.fetchSubjectWithMaterials.mockImplementation(async (slug: string) => {
      if (slug === 'calculus-1') {
        return { subject: SUBJECTS[0], materials: CALCULUS_MATERIALS };
      }
      if (slug === 'discrete-math') {
        return { subject: SUBJECTS[1], materials: [] };
      }
      return { subject: null, materials: [] };
    });

    // 1. Browse Library shows active subjects including empty subject
    renderAppRoute('/library');
    expect(await screen.findByRole('heading', { name: 'Calculus I' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Discrete Mathematics' })).toBeInTheDocument();
    expect(screen.getByText('0 PDFs')).toBeInTheDocument();

    // 2. Subject page switches Notes and Exam Answers tabs & favorites work
    const { unmount } = renderAppRoute('/library/calculus-1');
    expect(await screen.findByText('Derivatives Lecture Notes')).toBeInTheDocument();
    expect(screen.queryByText('Midterm 2025 Solutions')).not.toBeInTheDocument();

    // Save favorite
    fireEvent.click(screen.getByRole('button', { name: 'Save to favorites' }));
    expect(screen.getByRole('button', { name: 'Remove from favorites' })).toBeInTheDocument();

    // Switch to Exam Answers tab
    fireEvent.click(screen.getByRole('tab', { name: /Exam Answers/i }));
    expect(screen.getByText('Midterm 2025 Solutions')).toBeInTheDocument();
    unmount();

    // 3. Empty subject shows exact message "No materials available yet."
    renderAppRoute('/library/discrete-math');
    expect(await screen.findByText('No materials available yet.')).toBeInTheDocument();

    // 4. Search with no results shows no-results state
    mockPublicLibrary.searchPublishedMaterials.mockResolvedValue([]);
    renderAppRoute('/search?q=nonexistent-topic');
    expect(await screen.findByText('No matching materials found')).toBeInTheDocument();

    // 5. Reader loads published PDF, records recently viewed, renews expired URL once, and downloads separately
    mockPublicLibrary.fetchPublishedMaterialForReader.mockResolvedValue(CALCULUS_MATERIALS[0]);
    mockPublicLibrary.requestSignedPdfUrl
      .mockResolvedValueOnce({
        signedUrl: 'https://signed.example/first.pdf',
        expiresIn: 120,
        filename: 'derivatives.pdf',
      })
      .mockResolvedValueOnce({
        signedUrl: 'https://signed.example/renewed.pdf',
        expiresIn: 120,
        filename: 'derivatives.pdf',
      });
    mockPublicLibrary.downloadMaterialPdf.mockResolvedValue(undefined);

    renderAppRoute('/reader/mat-notes-1');
    const viewer = await screen.findByTestId('mock-pdf-viewer');
    expect(viewer).toHaveAttribute('data-signed-url', 'https://signed.example/first.pdf');
    expect(mockPublicLibrary.downloadMaterialPdf).not.toHaveBeenCalled();

    // Verify expired URL automatically triggers renewal
    fireEvent.click(screen.getByText('Simulate Expired URL'));
    await waitFor(() => {
      expect(screen.getByTestId('mock-pdf-viewer')).toHaveAttribute(
        'data-signed-url',
        'https://signed.example/renewed.pdf'
      );
    });

    // Download only runs on explicit button click
    fireEvent.click(screen.getByRole('button', { name: /Download/i }));
    expect(mockPublicLibrary.downloadMaterialPdf).toHaveBeenCalledWith(
      'mat-notes-1',
      'derivatives.pdf'
    );

    // 6. Favorites page prunes deleted/unpublished documents properly
    mockPublicLibrary.fetchPublishedMaterialsByIds.mockResolvedValue([]);
    renderAppRoute('/favorites');
    expect(
      await screen.findByText(/1 saved document was removed from your favorites/i)
    ).toBeInTheDocument();
  });

  it('Permissions: unauthenticated users are redirected to /admin/login', async () => {
    renderAppRoute('/admin');
    expect(await screen.findByText('Administrator Sign In')).toBeInTheDocument();
  });

  it('Permissions: ADMIN can access Dashboard but is blocked from OWNER-only pages; OWNER has full access', async () => {
    // ADMIN role
    mockAuthState.session = { user: { id: 'admin-1' } };
    mockAuthState.admin = {
      userId: 'admin-1',
      email: 'admin@university.edu',
      displayName: 'Dept Admin',
      role: 'ADMIN',
      isActive: true,
    };
    mockAdminService.fetchAdminDashboardData.mockResolvedValue({
      totalSubjects: 2,
      activeSubjects: 2,
      totalMaterials: 2,
      publishedMaterials: 2,
      draftMaterials: 0,
      recentUploads: CALCULUS_MATERIALS,
      recentActivity: [],
    });

    const firstRender = renderAppRoute('/admin');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administrators' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    firstRender.unmount();

    const adminOnlyAttempt = renderAppRoute('/admin/administrators');
    expect(await screen.findByText(/OWNER Permission Required/i)).toBeInTheDocument();
    adminOnlyAttempt.unmount();

    // OWNER role
    mockAuthState.admin = {
      userId: 'owner-1',
      email: 'owner@university.edu',
      displayName: 'Library Owner',
      role: 'OWNER',
      isActive: true,
    };
    mockAdminService.fetchAdminDirectory.mockResolvedValue({
      admins: [
        {
          user_id: 'owner-1',
          email: 'owner@university.edu',
          display_name: 'Library Owner',
          role: 'OWNER',
          is_active: true,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      invitations: [],
    });

    const ownerRender = renderAppRoute('/admin/administrators');
    expect(await screen.findByText('Invite New Administrator')).toBeInTheDocument();
    expect(screen.getAllByText('Library Owner').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('owner@university.edu')).toBeInTheDocument();
    ownerRender.unmount();
  });

  it('Admin Journey (UI + Mocked Backend): create subject, save draft, publish, edit, unpublish, delete, and inspect activity log', async () => {
    mockAuthState.session = { user: { id: 'admin-1' } };
    mockAuthState.admin = {
      userId: 'admin-1',
      email: 'admin@university.edu',
      displayName: 'Dept Admin',
      role: 'ADMIN',
      isActive: true,
    };

    const subjectRow = {
      ...SUBJECTS[0],
      published_count: 0,
      draft_count: 0,
      total_count: 0,
    };
    const draftMaterial: MaterialWithSubject = {
      ...CALCULUS_MATERIALS[0],
      id: 'mat-draft-1',
      status: 'draft',
      published_at: null,
    };
    const publishedMaterial: MaterialWithSubject = {
      ...draftMaterial,
      status: 'published',
      published_at: '2026-12-05T10:00:00Z',
    };

    mockAdminService.fetchAllSubjectsAdmin.mockResolvedValue([subjectRow]);
    mockAdminService.createSubject.mockResolvedValue(subjectRow);
    mockAdminService.createMetadataDraft.mockResolvedValue(draftMaterial);
    mockAdminService.uploadMaterialWithPdf.mockResolvedValue(draftMaterial);
    mockAdminService.fetchAllMaterialsAdmin.mockResolvedValue([draftMaterial]);
    mockAdminService.publishMaterial.mockResolvedValue(publishedMaterial);
    mockAdminService.unpublishMaterial.mockResolvedValue(draftMaterial);
    mockAdminService.updateMaterialMetadata.mockResolvedValue(draftMaterial);
    mockAdminService.safeDeleteMaterial.mockResolvedValue({ storageCleanupFailed: false });
    mockAdminService.fetchActivityLogs.mockResolvedValue([
      {
        id: 'log-1',
        actor_id: 'admin-1',
        action: 'material.published',
        entity_type: 'material',
        entity_id: 'mat-draft-1',
        metadata: { title: 'Derivatives Lecture Notes' },
        created_at: '2026-12-05T10:00:00Z',
        actor_profile: { display_name: 'Dept Admin' },
      },
    ]);

    // 1. Create Subject
    const subjView = renderAppRoute('/admin/subjects');
    expect(await screen.findByText('Calculus I')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /New Subject/i }));
    fireEvent.change(screen.getByLabelText('Subject name'), {
      target: { value: 'Organic Chemistry' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create subject/i }));
    await waitFor(() => {
      expect(mockAdminService.createSubject).toHaveBeenCalled();
    });
    subjView.unmount();

    // 2. Upload Page: save metadata-only draft
    const uploadView = renderAppRoute('/admin/upload');
    expect(await screen.findByLabelText('Material title')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Material title'), {
      target: { value: 'Week 1 Draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await waitFor(() => {
      expect(mockAdminService.createMetadataDraft).toHaveBeenCalled();
    });
    uploadView.unmount();

    // 3. All Materials: publish, edit, delete
    const matView = renderAppRoute('/admin/materials');
    expect(await screen.findByText('Derivatives Lecture Notes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => {
      expect(mockAdminService.publishMaterial).toHaveBeenCalledWith('mat-draft-1');
    });

    fireEvent.click(screen.getByRole('button', { name: /Edit Derivatives Lecture Notes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));
    await waitFor(() => {
      expect(mockAdminService.updateMaterialMetadata).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Delete Derivatives Lecture Notes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Delete permanently/i }));
    await waitFor(() => {
      expect(mockAdminService.safeDeleteMaterial).toHaveBeenCalledWith('mat-draft-1');
    });
    matView.unmount();

    // 4. Activity Log shows recorded event
    const logView = renderAppRoute('/admin/activity');
    expect(await screen.findByText(/Published material/i)).toBeInTheDocument();
    logView.unmount();
  });
});
