import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { canManageAccess, canManagePeople } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { AccessControlPage } from '../pages/AccessControlPage';
import { AdminAuditLogsPage } from '../pages/AdminAuditLogsPage';
import { AdminHealthPage } from '../pages/AdminHealthPage';
import { AdminSecurityPage } from '../pages/AdminSecurityPage';
import { AdminUsersPage } from '../pages/AdminUsersPage';
import { DashboardPage } from '../pages/DashboardPage';
import { DeveloperApplyPage } from '../pages/DeveloperApplyPage';
import { DeveloperPortalPage } from '../pages/DeveloperPortalPage';
import { DocumentDetailsPage } from '../pages/DocumentDetailsPage';
import { DocumentsPage } from '../pages/DocumentsPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { SetPasswordPage } from '../pages/SetPasswordPage';
import { SystemsPage } from '../pages/SystemsPage';

function RequireAuth({
  children,
  peopleManagerOnly = false,
  accessManagerOnly = false,
  adminOnly = false,
  developerOnly = false,
}: {
  children: ReactNode;
  peopleManagerOnly?: boolean;
  accessManagerOnly?: boolean;
  adminOnly?: boolean;
  developerOnly?: boolean;
}) {
  const { user, initializing } = useAuth();

  if (initializing) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#f8fafc] text-sm text-[#64748b]">
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (developerOnly) {
    if (user.role !== 'DEVELOPER') {
      return <Navigate to="/dashboard" replace />;
    }
    return <>{children}</>;
  }

  // External developers are strictly isolated inside /developer-portal
  if (user.role === 'DEVELOPER') {
    return <Navigate to="/developer-portal" replace />;
  }

  if (adminOnly && user.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  if (peopleManagerOnly && !canManagePeople(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (accessManagerOnly && !canManageAccess(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/set-password" element={<SetPasswordPage />} />
        <Route path="/developers" element={<DeveloperApplyPage />} />
        <Route
          path="/developer-portal"
          element={
            <RequireAuth developerOnly>
              <DeveloperPortalPage />
            </RequireAuth>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/documents"
          element={
            <RequireAuth>
              <DocumentsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/documents/:id"
          element={
            <RequireAuth>
              <DocumentDetailsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/access"
          element={
            <RequireAuth accessManagerOnly>
              <AccessControlPage />
            </RequireAuth>
          }
        />
        <Route
          path="/systems"
          element={
            <RequireAuth accessManagerOnly>
              <SystemsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RequireAuth peopleManagerOnly>
              <AdminUsersPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/security"
          element={
            <RequireAuth adminOnly>
              <AdminSecurityPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <RequireAuth adminOnly>
              <AdminAuditLogsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/health"
          element={
            <RequireAuth adminOnly>
              <AdminHealthPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
