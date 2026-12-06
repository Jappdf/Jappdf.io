import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { LoadingState } from './components/StateViews';
import { AuthProvider } from './context/AuthContext';
import { SidebarProvider } from './context/SidebarContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminLayout } from './layouts/AdminLayout';
import { StudentLayout } from './layouts/StudentLayout';

import { HomePage } from './pages/student/HomePage';
import { LibraryPage } from './pages/student/LibraryPage';
import { SubjectPage } from './pages/student/SubjectPage';
import { RecentlyAddedPage } from './pages/student/RecentlyAddedPage';
import { FavoritesPage } from './pages/student/FavoritesPage';
import { SearchPage } from './pages/student/SearchPage';

const ReaderPage = lazy(() =>
  import('./pages/student/ReaderPage').then((m) => ({ default: m.ReaderPage }))
);
const ToolsPage = lazy(() =>
  import('./pages/tools/ToolsPage').then((m) => ({ default: m.ToolsPage }))
);
const PhotoEditorPage = lazy(() =>
  import('./pages/tools/PhotoEditorPage').then((m) => ({ default: m.PhotoEditorPage }))
);
const ImageCompressorPage = lazy(() =>
  import('./pages/tools/ImageCompressorPage').then((m) => ({
    default: m.ImageCompressorPage,
  }))
);
const MergePdfPage = lazy(() =>
  import('./pages/tools/MergePdfPage').then((m) => ({ default: m.MergePdfPage }))
);
const PdfEditorPage = lazy(() =>
  import('./pages/tools/PdfEditorPage').then((m) => ({ default: m.PdfEditorPage }))
);
const ImageToPdfPage = lazy(() =>
  import('./pages/tools/ImageToPdfPage').then((m) => ({ default: m.ImageToPdfPage }))
);
const PdfCompressorPage = lazy(() =>
  import('./pages/tools/PdfCompressorPage').then((m) => ({ default: m.PdfCompressorPage }))
);
const PdfToImagesPage = lazy(() =>
  import('./pages/tools/PdfToImagesPage').then((m) => ({ default: m.PdfToImagesPage }))
);
const WordToPdfPage = lazy(() =>
  import('./pages/tools/WordToPdfPage').then((m) => ({ default: m.WordToPdfPage }))
);
const PdfToWordPage = lazy(() =>
  import('./pages/tools/PdfToWordPage').then((m) => ({ default: m.PdfToWordPage }))
);
const WordCompressorPage = lazy(() =>
  import('./pages/tools/WordCompressorPage').then((m) => ({ default: m.WordCompressorPage }))
);
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const BootstrapOwnerPage = lazy(() =>
  import('./pages/admin/BootstrapOwnerPage').then((m) => ({ default: m.BootstrapOwnerPage }))
);
const AcceptInvitePage = lazy(() =>
  import('./pages/admin/AcceptInvitePage').then((m) => ({ default: m.AcceptInvitePage }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/admin/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const SubjectsPage = lazy(() =>
  import('./pages/admin/SubjectsPage').then((m) => ({ default: m.SubjectsPage }))
);
const MaterialsPage = lazy(() =>
  import('./pages/admin/MaterialsPage').then((m) => ({ default: m.MaterialsPage }))
);
const UploadPage = lazy(() =>
  import('./pages/admin/UploadPage').then((m) => ({ default: m.UploadPage }))
);
const AdministratorsPage = lazy(() =>
  import('./pages/admin/AdministratorsPage').then((m) => ({ default: m.AdministratorsPage }))
);
const ActivityLogPage = lazy(() =>
  import('./pages/admin/ActivityLogPage').then((m) => ({ default: m.ActivityLogPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-xs">
        <LoadingState message="Loading page..." />
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-page px-4 text-center text-text-primary">
      <h1 className="font-serif-heading text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-text-secondary">
        The page you requested does not exist in jappdf.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
      >
        Return to Student Library
      </Link>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <SidebarProvider>
        <AuthProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Student Portal */}
                <Route element={<StudentLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/library" element={<LibraryPage />} />
                  <Route path="/library/:slug" element={<SubjectPage />} />
                  <Route path="/recent" element={<RecentlyAddedPage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/tools" element={<ToolsPage />} />
                  <Route path="/tools/photo-editor" element={<PhotoEditorPage />} />
                  <Route path="/tools/image-compressor" element={<ImageCompressorPage />} />
                  <Route path="/tools/merge-pdf" element={<MergePdfPage />} />
                  <Route path="/tools/pdf-editor" element={<PdfEditorPage />} />
                  <Route path="/tools/image-to-pdf" element={<ImageToPdfPage />} />
                  <Route path="/tools/pdf-compressor" element={<PdfCompressorPage />} />
                  <Route path="/tools/pdf-to-images" element={<PdfToImagesPage />} />
                  <Route path="/tools/word-to-pdf" element={<WordToPdfPage />} />
                  <Route path="/tools/pdf-to-word" element={<PdfToWordPage />} />
                  <Route path="/tools/word-compressor" element={<WordCompressorPage />} />
                </Route>

                {/* Built-in PDF Reader */}
                <Route path="/reader/:materialId" element={<ReaderPage />} />

                {/* Admin Public Auth / Onboarding Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/admin/bootstrap" element={<BootstrapOwnerPage />} />
                <Route path="/admin/accept-invite" element={<AcceptInvitePage />} />
                <Route path="/admin/reset-password" element={<ResetPasswordPage />} />

                {/* Protected Admin Portal */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="subjects" element={<SubjectsPage />} />
                  <Route path="materials" element={<MaterialsPage />} />
                  <Route path="upload" element={<UploadPage />} />
                  <Route path="administrators" element={<AdministratorsPage />} />
                  <Route path="activity" element={<ActivityLogPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </SidebarProvider>
    </ThemeProvider>
  );
}

export default App;
