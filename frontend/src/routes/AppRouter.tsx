import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { UserRole } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { AdminAccessRequestsPage } from '../pages/AdminAccessRequestsPage';
import { AdminUsersPage } from '../pages/AdminUsersPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { RequestAccessPage } from '../pages/RequestAccessPage';
import { RequestSubmittedPage } from '../pages/RequestSubmittedPage';
import { SetPasswordPage } from '../pages/SetPasswordPage';

function RequireAuth({ children, role }: { children: ReactNode; role?: UserRole }) {
  const { user, initializing } = useAuth();

  if (initializing) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-white text-sm text-[#6a6a6a]">
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (role && user.role !== role) {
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
        <Route path="/request-access" element={<RequestAccessPage />} />
        <Route path="/request-submitted" element={<RequestSubmittedPage />} />
        <Route path="/set-password" element={<SetPasswordPage />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/access-requests"
          element={
            <RequireAuth role="ADMIN">
              <AdminAccessRequestsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RequireAuth role="ADMIN">
              <AdminUsersPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
