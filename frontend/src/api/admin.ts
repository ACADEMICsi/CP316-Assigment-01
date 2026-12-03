import { apiRequest } from './client';
import type { UserRole, UserStatus, UserSummary } from './auth';

export interface ActionLinkResponse {
  user: UserSummary;
  actionUrl: string;
  expiresAt: string;
  emailSent: boolean;
  emailStatusMessage: string;
}

export interface InviteUserPayload {
  name: string;
  email: string;
  department?: string;
  role: UserRole;
}

export interface UpdateUserPayload {
  name?: string;
  department?: string;
  role?: UserRole;
  status?: UserStatus;
}

export function listAccessRequests(status?: UserStatus): Promise<UserSummary[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<UserSummary[]>(`/api/v1/access-requests${query}`);
}

export function approveAccessRequest(id: string): Promise<ActionLinkResponse> {
  return apiRequest<ActionLinkResponse>(`/api/v1/access-requests/${id}/approve`, {
    method: 'POST',
  });
}

export function rejectAccessRequest(id: string): Promise<UserSummary> {
  return apiRequest<UserSummary>(`/api/v1/access-requests/${id}/reject`, {
    method: 'POST',
  });
}

export function listUsers(): Promise<UserSummary[]> {
  return apiRequest<UserSummary[]>('/api/v1/users');
}

export function inviteUser(payload: InviteUserPayload): Promise<ActionLinkResponse> {
  return apiRequest<ActionLinkResponse>('/api/v1/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUser(id: string, payload: UpdateUserPayload): Promise<UserSummary> {
  return apiRequest<UserSummary>(`/api/v1/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createResetLink(id: string): Promise<ActionLinkResponse> {
  return apiRequest<ActionLinkResponse>(`/api/v1/users/${id}/reset-link`, {
    method: 'POST',
  });
}
