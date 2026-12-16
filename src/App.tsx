import { lazy, Suspense } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout, Toasts } from './components/Layout';
import { WhatsAppHandoffDialog } from './components/WhatsAppHandoffDialog';
import { StudioProvider } from './context/StudioContext';
import { StudioUIProvider } from './context/StudioUIContext';
import { ToastProvider } from './context/ToastContext';

const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const CollectionPage = lazy(() => import('./pages/CollectionPage').then((module) => ({ default: module.CollectionPage })));
const StudioPage = lazy(() => import('./pages/StudioPage').then((module) => ({ default: module.StudioPage })));
const StoryPage = lazy(() => import('./pages/StoryPage').then((module) => ({ default: module.StoryPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((module) => ({ default: module.ContactPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((module) => ({ default: module.PrivacyPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })));

function PageLoader() {
  return <div className="page-loader" role="status"><span>Rida</span><i /><small>Preparing something beautiful…</small></div>;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <StudioProvider>
          <StudioUIProvider>
            <ErrorBoundary>
              <BrowserRouter>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route element={<Layout />}>
                      <Route index element={<HomePage />} />
                      <Route path="collection" element={<CollectionPage />} />
                      <Route path="studio" element={<StudioPage />} />
                      <Route path="story" element={<StoryPage />} />
                      <Route path="contact" element={<ContactPage />} />
                      <Route path="privacy" element={<PrivacyPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Route>
                    <Route path="admin" element={<AdminPage />} />
                  </Routes>
                </Suspense>
                <WhatsAppHandoffDialog />
                <Toasts />
              </BrowserRouter>
            </ErrorBoundary>
          </StudioUIProvider>
        </StudioProvider>
      </ToastProvider>
    </MotionConfig>
  );
}
