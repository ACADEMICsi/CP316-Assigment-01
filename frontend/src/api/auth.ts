import { apiRequest } from './client';

export type UserRole = 'ADMIN' | 'STAFF' | 'DEVELOPER';
export type UserPosition = 'OFFICER' | 'HEAD' | 'SYSTEM_ADMIN' | 'DEVELOPER';
export type UserStatus = 'INVITED' | 'ACTIVE' | 'DISABLED' | 'PENDING' | 'REJECTED';

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  departmentCode: string | null;
  department: string | null;
  organizationName?: string | null;
  position: UserPosition;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

export interface ColleagueSummary {
  id: string;
  name: string;
  email: string;
  departmentCode: string | null;
  department: string | null;
  position: UserPosition;
}

export interface AuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: UserSummary;
}

export interface MessageResponse {
  message: string;
}

export interface SetupPasswordPayload {
  token: string;
  password: string;
  confirmPassword: string;
}

export function canManagePeople(user: UserSummary | null): boolean {
  if (!user) return false;
  return user.role === 'ADMIN' || user.departmentCode === 'HR';
}

export function canManageAccess(user: UserSummary | null): boolean {
  if (!user) return false;
  return user.role === 'ADMIN' || user.position === 'HEAD';
}

export function formatPosition(position: UserPosition, departmentCode?: string | null): string {
  switch (position) {
    case 'HEAD':
      return departmentCode?.toUpperCase() === 'EXECUTIVES' ? 'Executive' : 'Department Head';
    case 'SYSTEM_ADMIN':
      return 'System Administrator';
    case 'DEVELOPER':
      return 'External Developer';
    default:
      return 'Officer';
  }
}

export function listColleagueDirectory(): Promise<ColleagueSummary[]> {
  return apiRequest<ColleagueSummary[]>('/api/v1/users/directory');
}

export function resolveColleagueByEmail(email: string): Promise<ColleagueSummary> {
  const qs = new URLSearchParams({ email: email.trim() });
  return apiRequest<ColleagueSummary>(`/api/v1/users/resolve?${qs.toString()}`);
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export function refreshSession(): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/v1/auth/refresh', {
    method: 'POST',
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export function logout(): Promise<MessageResponse> {
  return apiRequest<MessageResponse>('/api/v1/auth/logout', {
    method: 'POST',
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export function getMe(): Promise<UserSummary> {
  return apiRequest<UserSummary>('/api/v1/auth/me');
}

export function setupPassword(payload: SetupPasswordPayload): Promise<MessageResponse> {
  return apiRequest<MessageResponse>('/api/v1/auth/setup-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export function requestPasswordReset(email: string): Promise<MessageResponse> {
  return apiRequest<MessageResponse>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
    skipAuth: true,
    skipRefreshRetry: true,
  });
}
