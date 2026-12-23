import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ManagerLayout } from './components/ManagerLayout';
import { ManagerRouteGuard } from './components/ManagerRouteGuard';
import { AuthProvider } from './contexts/AuthContext';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { LearnerProfilePage } from './pages/LearnerProfilePage';
import { LearnersPage } from './pages/LearnersPage';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ManagerRouteGuard />}>
              <Route path="/manager" element={<ManagerLayout />}>
                <Route index element={<OverviewPage />} />
                <Route path="learners" element={<LearnersPage />} />
                <Route path="learners/:uid" element={<LearnerProfilePage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/manager" replace />} />
            <Route path="*" element={<Navigate to="/manager" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
