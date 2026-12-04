import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { OfflineProvider } from './contexts/OfflineContext';
import { AppShell } from './components/layout/AppShell';
import { LoadingState } from './components/ui/Primitives';
import { PublicReportPage } from './pages/PublicReportPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SourcesPage } from './pages/SourcesPage';
import { SourceDetailPage } from './pages/SourceDetailPage';
import { MapPage } from './pages/MapPage';
import { IssuesPage } from './pages/IssuesPage';
import { RepairsPage } from './pages/RepairsPage';
import { InspectionsPage } from './pages/InspectionsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { UsersPage } from './pages/UsersPage';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { RoleName } from './types';

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  roles?: RoleName[];
}> = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/app/dashboard" replace />;
  }
  return <>{children}</>;
};

const HomeRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState />;
  if (user) {
    return (
      <Navigate
        to={user.role === 'REPAIR_WORKER' ? '/app/repairs' : '/app/dashboard'}
        replace
      />
    );
  }
  return <Navigate to="/report" replace />;
};

export function App() {
  return (
    <AuthProvider>
      <OfflineProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/report" element={<PublicReportPage />} />
            <Route path="/source/:sourceCode" element={<PublicReportPage />} />
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/app/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="sources" element={<SourcesPage />} />
              <Route path="sources/:idOrCode" element={<SourceDetailPage />} />
              <Route path="map" element={<MapPage />} />
              <Route
                path="issues"
                element={
                  <ProtectedRoute
                    roles={['SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR']}
                  >
                    <IssuesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="repairs"
                element={
                  <ProtectedRoute
                    roles={['SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'REPAIR_WORKER']}
                  >
                    <RepairsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="inspections"
                element={
                  <ProtectedRoute
                    roles={['SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR']}
                  >
                    <InspectionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="analytics"
                element={
                  <ProtectedRoute
                    roles={['SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR']}
                  >
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route
                path="users"
                element={
                  <ProtectedRoute roles={['SUPER_ADMIN', 'ORG_ADMIN']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="organizations"
                element={
                  <ProtectedRoute
                    roles={['SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER']}
                  >
                    <OrganizationsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </OfflineProvider>
    </AuthProvider>
  );
}

export default App;
