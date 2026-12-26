import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';

const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const SignUpPage = lazy(() =>
  import('./pages/SignUpPage').then((m) => ({ default: m.SignUpPage }))
);
const SignInPage = lazy(() =>
  import('./pages/SignInPage').then((m) => ({ default: m.SignInPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const OwnerInvitePage = lazy(() =>
  import('./pages/OwnerInvitePage').then((m) => ({ default: m.OwnerInvitePage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SubmitWebsitePage = lazy(() =>
  import('./pages/SubmitWebsitePage').then((m) => ({ default: m.SubmitWebsitePage }))
);
const WebsiteDetailsPage = lazy(() =>
  import('./pages/WebsiteDetailsPage').then((m) => ({ default: m.WebsiteDetailsPage }))
);
const RedirectConfirmPage = lazy(() =>
  import('./pages/RedirectConfirmPage').then((m) => ({ default: m.RedirectConfirmPage }))
);
const ComparePage = lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const HelpCenterPage = lazy(() =>
  import('./pages/HelpCenterPage').then((m) => ({ default: m.HelpCenterPage }))
);
const LegalPage = lazy(() =>
  import('./pages/LegalPage').then((m) => ({ default: m.LegalPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <Loader2 className="w-8 h-8 animate-spin text-[var(--accent-primary)]" />
  </div>
);

const NotFoundPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-3">
    <h1 className="text-3xl font-bold text-[var(--text-primary)]">Page Not Found</h1>
    <p className="text-[var(--text-secondary)]">
      The page you are looking for does not exist on LinkSPOT.
    </p>
  </div>
);

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Layout>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/websites/:slug" element={<WebsiteDetailsPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/go/:id" element={<RedirectConfirmPage />} />
                <Route path="/submit" element={<SubmitWebsitePage />} />
                <Route path="/signin" element={<SignInPage />} />
                <Route path="/signup" element={<SignUpPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/owner" element={<AdminDashboardPage />} />
                <Route path="/owner-invite" element={<OwnerInvitePage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/help" element={<HelpCenterPage />} />
                <Route
                  path="/privacy"
                  element={
                    <LegalPage
                      title="Privacy Policy"
                      summary="LinkSPOT respects your privacy and stores only the account, submission, review, and bookmark data required to operate the platform."
                    />
                  }
                />
                <Route
                  path="/terms"
                  element={
                    <LegalPage
                      title="Terms of Service"
                      summary="By using LinkSPOT, you agree to submit accurate website information, write honest reviews, and refrain from spam or abusive behavior."
                    />
                  }
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
