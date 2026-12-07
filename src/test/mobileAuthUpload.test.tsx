import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { SidebarProvider } from '../context/SidebarContext';
import { AdminLayout } from '../layouts/AdminLayout';
import { UploadPage } from '../pages/admin/UploadPage';
import { buildTestPdfBytes } from './testPdfHelper';

type AuthCallback = (event: string, session: Session | null) => void;

const mockSupaState = vi.hoisted(() => ({
  callback: null as AuthCallback | null,
  roleActive: true,
  subjects: [
    {
      id: 'subj-1',
      name: 'Cloud Data Analytics',
      slug: 'cloud-data-analytics',
      description: '',
      semester_type: 'ongoing',
      is_active: true,
      sort_order: 10,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
      published_count: 1,
      draft_count: 0,
      total_count: 1,
    },
  ],
}));

const MOCK_SESSION = {
  access_token: 'token-123',
  user: {
    id: 'owner-1',
    email: 'owner@university.edu',
  },
} as unknown as Session;

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: MOCK_SESSION }, error: null })),
      onAuthStateChange: vi.fn((cb: AuthCallback) => {
        mockSupaState.callback = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(async () => undefined),
    },
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            if (table === 'admin_roles') {
              return { data: { role: 'OWNER', is_active: mockSupaState.roleActive }, error: null };
            }
            if (table === 'profiles') {
              return { data: { display_name: 'Owner' }, error: null };
            }
            return { data: null, error: null };
          },
        }),
      }),
    })),
  },
  getSupabaseClient: vi.fn(),
}));

vi.mock('../services/adminService', () => ({
  fetchAllSubjectsAdmin: vi.fn(async () => mockSupaState.subjects),
  uploadMaterialWithPdf: vi.fn(),
  createMetadataDraft: vi.fn(),
}));

describe('Mobile file-picker tab resume stability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupaState.callback = null;
    mockSupaState.roleActive = true;
  });

  it('preserves UploadPage form title and selected PDF when Supabase fires SIGNED_IN / TOKEN_REFRESHED on tab focus', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/admin/upload']}>
        <ThemeProvider>
          <SidebarProvider>
            <AuthProvider>
              <Routes>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route path="upload" element={<UploadPage />} />
                </Route>
              </Routes>
            </AuthProvider>
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const titleInput = (await screen.findByLabelText('Material title')) as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: 'Cloud Notes Unit 1' } });
    expect(titleInput.value).toBe('Cloud Notes Unit 1');

    // Simulate returning from Android file picker: browser tab visibility regain fires SIGNED_IN / TOKEN_REFRESHED
    expect(mockSupaState.callback).not.toBeNull();
    await act(async () => {
      mockSupaState.callback?.('SIGNED_IN', MOCK_SESSION);
      mockSupaState.callback?.('TOKEN_REFRESHED', MOCK_SESSION);
    });

    // Attach PDF right after picker return (exact race condition seen on Android)
    const pdfBytes = buildTestPdfBytes(['Cloud Data Analytics']);
    const mobilePdf = new File([pdfBytes.buffer as ArrayBuffer], 'cloud_notes.pdf', {
      type: 'application/octet-stream',
    });
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [mobilePdf] } });

    expect(await screen.findByText('cloud_notes.pdf')).toBeInTheDocument();
    expect((screen.getByLabelText('Material title') as HTMLInputElement).value).toBe(
      'Cloud Notes Unit 1'
    );
    expect(screen.queryByText('Loading subjects...')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish Material' })).toBeEnabled();

    // Ensure revocation via TOKEN_REFRESHED still revokes access cleanly
    mockSupaState.roleActive = false;
    await act(async () => {
      mockSupaState.callback?.('TOKEN_REFRESHED', MOCK_SESSION);
    });
    await waitFor(() => {
      expect(screen.getByText(/Administrator Access Required/i)).toBeInTheDocument();
    });
  });
});
