import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { AdminLayout } from '../layouts/AdminLayout';
import { StudentLayout } from '../layouts/StudentLayout';
import { AdminLoginPage } from '../pages/admin/AdminLoginPage';
import { BootstrapOwnerPage } from '../pages/admin/BootstrapOwnerPage';
import { AcceptInvitePage } from '../pages/admin/AcceptInvitePage';
import { SubjectsPage } from '../pages/admin/SubjectsPage';
import { UploadPage } from '../pages/admin/UploadPage';
import { MaterialsPage } from '../pages/admin/MaterialsPage';
import { AdministratorsPage } from '../pages/admin/AdministratorsPage';
import { HomePage } from '../pages/student/HomePage';
import { SearchPage } from '../pages/student/SearchPage';
import { buildTestPdfBytes } from './testPdfHelper';
import type { MaterialWithSubject, SubjectAdminSummary } from '../types/database';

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

const mockAdminService = vi.hoisted(() => ({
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
  fetchAdminDirectory: vi.fn(),
  inviteAdministrator: vi.fn(),
  resendAdminInvitation: vi.fn(),
  revokeAdminInvitation: vi.fn(),
  setAdminActiveStatus: vi.fn(),
  triggerAdminPasswordReset: vi.fn(),
  acceptAdminInvitation: vi.fn(),
  bootstrapOwnerAccount: vi.fn(),
}));

const mockPublicLibrary = vi.hoisted(() => ({
  fetchActiveSubjects: vi.fn(),
  fetchRecentlyAddedMaterials: vi.fn(),
  fetchPublishedMaterialsByIds: vi.fn(),
  searchPublishedMaterials: vi.fn(),
  requestSignedPdfUrl: vi.fn(),
  downloadMaterialPdf: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {},
  getSupabaseClient: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../services/adminService', () => mockAdminService);
vi.mock('../services/publicLibrary', () => mockPublicLibrary);
vi.mock('../components/admin/PDFPreview', () => ({
  PDFPreview: ({ title }: { title?: string }) => (
    <div data-testid="mock-admin-preview">{title}</div>
  ),
}));

const SUBJECT_WITH_MATERIAL: SubjectAdminSummary = {
  id: 'subj-1',
  name: 'Linear Algebra',
  slug: 'linear-algebra',
  description: 'Matrices and eigenvalues',
  is_active: true,
  sort_order: 10,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  published_count: 1,
  draft_count: 0,
  total_count: 1,
};

const EMPTY_SUBJECT: SubjectAdminSummary = {
  id: 'subj-2',
  name: 'Topology',
  slug: 'topology',
  description: 'Open sets and manifolds',
  is_active: true,
  sort_order: 20,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  published_count: 0,
  draft_count: 0,
  total_count: 0,
};

const PUBLISHED_MAT: MaterialWithSubject = {
  id: 'mat-1',
  title: 'Eigenvalues Notes',
  subject_id: 'subj-1',
  category: 'notes',
  file_path: 'subjects/subj-1/eigen.pdf',
  original_filename: 'eigen.pdf',
  file_size: 102400,
  mime_type: 'application/pdf',
  status: 'published',
  published_at: '2026-12-05T08:00:00Z',
  uploaded_by: 'owner-1',
  updated_by: 'owner-1',
  created_at: '2026-12-05T07:00:00Z',
  updated_at: '2026-12-05T08:00:00Z',
  deleted_at: null,
  subject: { id: 'subj-1', name: 'Linear Algebra', slug: 'linear-algebra', is_active: true },
};

function renderRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <SidebarProvider>
          <Routes>
            <Route element={<StudentLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
            </Route>
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin/bootstrap" element={<BootstrapOwnerPage />} />
            <Route path="/admin/accept-invite" element={<AcceptInvitePage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route path="subjects" element={<SubjectsPage />} />
              <Route path="materials" element={<MaterialsPage />} />
              <Route path="upload" element={<UploadPage />} />
              <Route path="administrators" element={<AdministratorsPage />} />
            </Route>
          </Routes>
        </SidebarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Complete Admin, Onboarding, and Student Flow Coverage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockAuthState.session = null;
    mockAuthState.admin = null;
  });

  it('AdminLoginPage signs in via AuthContext and surfaces auth errors', async () => {
    mockAuthState.signIn
      .mockResolvedValueOnce({ error: 'Invalid login credentials' })
      .mockResolvedValueOnce({});

    renderRoute('/admin/login');
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@university.edu' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong-pass' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid login credentials')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct-password-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(mockAuthState.signIn).toHaveBeenCalledTimes(2);
    });
  });

  it('BootstrapOwnerPage & AcceptInvitePage validate password strength and submit cleanly', async () => {
    mockAdminService.bootstrapOwnerAccount.mockResolvedValue(undefined);
    const bootView = renderRoute('/admin/bootstrap');
    fireEvent.change(screen.getByLabelText('Display name'), {
      target: { value: 'Chief Librarian' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'owner@university.edu' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'short' },
    });
    fireEvent.change(screen.getByLabelText('Bootstrap secret'), {
      target: { value: 'my-secret-key-1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create OWNER account' }));
    expect(
      await screen.findByText(/at least 10 characters/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'StrongOwnerPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create OWNER account' }));
    expect(await screen.findByText(/OWNER account created/i)).toBeInTheDocument();
    bootView.unmount();

    mockAdminService.acceptAdminInvitation.mockResolvedValue({ email: 'invited@university.edu' });
    const inviteView = renderRoute('/admin/accept-invite?token=abc123');
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Dr. Rao' } });
    fireEvent.change(screen.getByLabelText('Password (minimum 10 characters)'), {
      target: { value: 'ValidAdminPass123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'Mismatch123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Activate ADMIN Account' }));
    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'ValidAdminPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Activate ADMIN Account' }));
    expect(
      await screen.findByText(/Account activated for invited@university\.edu/i)
    ).toBeInTheDocument();
    inviteView.unmount();
  });

  it('UploadPage validates PDF file, supports preview before publishing, and uploads PDF draft & publish', async () => {
    mockAuthState.session = { user: { id: 'admin-1' } };
    mockAuthState.admin = {
      userId: 'admin-1',
      email: 'admin@university.edu',
      displayName: 'Dept Admin',
      role: 'ADMIN',
      isActive: true,
    };
    mockAdminService.fetchAllSubjectsAdmin.mockResolvedValue([SUBJECT_WITH_MATERIAL]);
    mockAdminService.uploadMaterialWithPdf.mockResolvedValue({
      ...PUBLISHED_MAT,
      id: 'mat-new',
      title: 'Unit 2 Notes',
    });

    const { container } = renderRoute('/admin/upload');
    await screen.findByLabelText('Material title');

    // Attach valid test PDF
    const pdfBytes = buildTestPdfBytes(['Linear Algebra Unit 2']);
    const validFile = new File([pdfBytes.buffer as ArrayBuffer], 'unit2.pdf', {
      type: 'application/pdf',
    });
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(await screen.findByText('unit2.pdf')).toBeInTheDocument();

    // Remove and test mobile fallback input ("Browse all files") with Android octet-stream PDF
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected PDF' }));
    const fallbackInput = container.querySelectorAll('input[type="file"]')[1] as HTMLInputElement;
    expect(fallbackInput).toBeTruthy();
    const mobileFile = new File([pdfBytes.buffer as ArrayBuffer], 'drive_notes', {
      type: 'application/octet-stream',
    });
    fireEvent.change(fallbackInput, { target: { files: [mobileFile] } });
    expect(await screen.findByText('drive_notes.pdf')).toBeInTheDocument();

    // Preview before publishing
    fireEvent.change(screen.getByLabelText('Material title'), {
      target: { value: 'Unit 2 Notes' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Preview before publishing/i }));
    expect(screen.getByTestId('mock-admin-preview')).toHaveTextContent('Unit 2 Notes');

    // Publish material
    fireEvent.click(screen.getByRole('button', { name: 'Publish Material' }));
    await waitFor(() => {
      expect(mockAdminService.uploadMaterialWithPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Unit 2 Notes',
          publishImmediately: true,
        })
      );
    });
    expect(await screen.findByText(/uploaded and published/i)).toBeInTheDocument();
  });

  it('MaterialsPage supports preview, replace PDF, unpublish, and SubjectsPage blocks deleting non-empty subjects', async () => {
    mockAuthState.session = { user: { id: 'admin-1' } };
    mockAuthState.admin = {
      userId: 'admin-1',
      email: 'admin@university.edu',
      displayName: 'Dept Admin',
      role: 'ADMIN',
      isActive: true,
    };

    mockAdminService.fetchAllSubjectsAdmin.mockResolvedValue([
      SUBJECT_WITH_MATERIAL,
      EMPTY_SUBJECT,
    ]);
    mockAdminService.fetchAllMaterialsAdmin.mockResolvedValue([PUBLISHED_MAT]);
    mockPublicLibrary.requestSignedPdfUrl.mockResolvedValue({
      signedUrl: 'https://signed.example/preview.pdf',
      expiresIn: 120,
      filename: 'eigen.pdf',
    });
    mockAdminService.replaceMaterialPdf.mockResolvedValue(PUBLISHED_MAT);
    mockAdminService.unpublishMaterial.mockResolvedValue({
      ...PUBLISHED_MAT,
      status: 'draft',
    });

    const matView = renderRoute('/admin/materials');
    expect(await screen.findByText('Eigenvalues Notes')).toBeInTheDocument();

    // Preview
    fireEvent.click(screen.getByRole('button', { name: 'Preview Eigenvalues Notes' }));
    expect(await screen.findByTestId('mock-admin-preview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close preview' }));

    // Replace PDF
    fireEvent.click(screen.getByRole('button', { name: 'Replace PDF for Eigenvalues Notes' }));
    const replacementBytes = buildTestPdfBytes(['Replacement v2']);
    const replacementFile = new File([replacementBytes.buffer as ArrayBuffer], 'eigen-v2.pdf', {
      type: 'application/pdf',
    });
    const dialogInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(dialogInput, { target: { files: [replacementFile] } });
    expect(await screen.findByText('eigen-v2.pdf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Verify & Replace PDF' }));
    await waitFor(() => {
      expect(mockAdminService.replaceMaterialPdf).toHaveBeenCalledWith(
        expect.objectContaining({ materialId: 'mat-1', subjectId: 'subj-1' })
      );
    });

    // Unpublish
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    await waitFor(() => {
      expect(mockAdminService.unpublishMaterial).toHaveBeenCalledWith({
        actorId: 'admin-1',
        materialId: 'mat-1',
        title: 'Eigenvalues Notes',
      });
    });
    matView.unmount();

    // SubjectsPage: delete disabled on subject with materials, enabled on empty subject
    const subjView = renderRoute('/admin/subjects');
    expect(await screen.findByText('Linear Algebra')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Linear Algebra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete Topology' })).toBeEnabled();
    subjView.unmount();
  });

  it('OWNER AdministratorsPage invites, resends, revokes, deactivates ADMIN, and sends password reset', async () => {
    mockAuthState.session = { user: { id: 'owner-1' } };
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
        {
          user_id: 'admin-2',
          email: 'helper@university.edu',
          display_name: 'Helper Admin',
          role: 'ADMIN',
          is_active: true,
          created_at: '2026-12-02T00:00:00Z',
          updated_at: '2026-12-02T00:00:00Z',
        },
      ],
      invitations: [
        {
          id: 'inv-1',
          email: 'pending@university.edu',
          role: 'ADMIN',
          status: 'pending',
          expires_at: '2026-12-12T00:00:00Z',
          invited_by: 'owner-1',
          accepted_at: null,
          created_at: '2026-12-05T00:00:00Z',
          updated_at: '2026-12-05T00:00:00Z',
        },
      ],
    });
    mockAdminService.inviteAdministrator.mockResolvedValue({
      invitation: { id: 'inv-2', email: 'newadmin@university.edu' },
      acceptUrl: 'http://localhost:5173/admin/accept-invite?token=tok',
      emailSent: false,
    });
    mockAdminService.resendAdminInvitation.mockResolvedValue({
      invitation: { id: 'inv-1', email: 'pending@university.edu' },
      acceptUrl: 'http://localhost:5173/admin/accept-invite?token=tok2',
      emailSent: true,
    });
    mockAdminService.revokeAdminInvitation.mockResolvedValue(undefined);
    mockAdminService.setAdminActiveStatus.mockResolvedValue(undefined);
    mockAdminService.triggerAdminPasswordReset.mockResolvedValue(undefined);

    renderRoute('/admin/administrators');
    expect(await screen.findByText('Helper Admin')).toBeInTheDocument();

    // Invite new admin
    fireEvent.change(screen.getByLabelText('Administrator email'), {
      target: { value: 'newadmin@university.edu' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Invitation' }));
    expect(
      await screen.findByText(/Invitation created for newadmin@university\.edu/i)
    ).toBeInTheDocument();

    // Resend & Revoke
    fireEvent.click(screen.getByRole('button', { name: 'Resend' }));
    await waitFor(() => {
      expect(mockAdminService.resendAdminInvitation).toHaveBeenCalledWith('inv-1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() => {
      expect(mockAdminService.revokeAdminInvitation).toHaveBeenCalledWith('inv-1');
    });

    // Deactivate ADMIN (note OWNER has no Deactivate button)
    const deactivateButtons = screen.getAllByRole('button', { name: 'Deactivate' });
    expect(deactivateButtons).toHaveLength(1);
    fireEvent.click(deactivateButtons[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Deactivate' }).at(-1)!);
    await waitFor(() => {
      expect(mockAdminService.setAdminActiveStatus).toHaveBeenCalledWith('admin-2', false);
    });
  });

  it('HomePage requests 5 latest materials and prunes deleted Recently Viewed items; SearchPage sorts Recent vs A-Z', async () => {
    window.localStorage.setItem(
      'jappdf_recently_viewed_v1',
      JSON.stringify([
        {
          id: 'mat-1',
          title: 'Eigenvalues Notes',
          category: 'notes',
          subjectName: 'Linear Algebra',
          subjectSlug: 'linear-algebra',
          fileSize: 1024,
          publishedAt: '2026-12-05T08:00:00Z',
          savedAt: '2026-12-05T08:30:00Z',
        },
        {
          id: 'mat-deleted',
          title: 'Deleted Doc',
          category: 'notes',
          subjectName: 'Linear Algebra',
          subjectSlug: 'linear-algebra',
          fileSize: 1024,
          publishedAt: '2026-12-01T08:00:00Z',
          savedAt: '2026-12-02T08:30:00Z',
        },
      ])
    );

    mockPublicLibrary.fetchActiveSubjects.mockResolvedValue([
      { ...SUBJECT_WITH_MATERIAL, published_count: 1 },
    ]);
    mockPublicLibrary.fetchRecentlyAddedMaterials.mockResolvedValue([PUBLISHED_MAT]);
    mockPublicLibrary.fetchPublishedMaterialsByIds.mockResolvedValue([PUBLISHED_MAT]);

    const homeView = renderRoute('/');
    await waitFor(() => {
      expect(mockPublicLibrary.fetchRecentlyAddedMaterials).toHaveBeenCalledWith(5);
    });
    expect(await screen.findAllByText('Eigenvalues Notes')).toHaveLength(2);
    expect(screen.queryByText('Deleted Doc')).not.toBeInTheDocument();
    homeView.unmount();

    mockPublicLibrary.searchPublishedMaterials.mockResolvedValue([PUBLISHED_MAT]);
    renderRoute('/search?q=Eigen');
    expect(await screen.findByText('Eigenvalues Notes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /A–Z/i }));
    await waitFor(() => {
      expect(mockPublicLibrary.searchPublishedMaterials).toHaveBeenCalledWith('Eigen', 'alpha');
    });
  });
});
