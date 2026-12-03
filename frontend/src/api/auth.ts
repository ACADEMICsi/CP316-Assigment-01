import { apiRequest } from './client';

export type UserRole = 'ADMIN' | 'STAFF';
export type UserStatus = 'PENDING' | 'INVITED' | 'ACTIVE' | 'REJECTED' | 'DISABLED';

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  department: string | null;
  role: UserRole;
  status: UserStatus;
  requestReason: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: UserSummary;
}

export interface MessageResponse {
  message: string;
}

export interface AccessRequestPayload {
  name: string;
  email: string;
  department: string;
  reason: string;
}

export interface SetupPasswordPayload {
  token: string;
  password: string;
  confirmPassword: string;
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

export function submitAccessRequest(payload: AccessRequestPayload): Promise<MessageResponse> {
  return apiRequest<MessageResponse>('/api/v1/auth/access-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
    skipRefreshRetry: true,
  });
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
