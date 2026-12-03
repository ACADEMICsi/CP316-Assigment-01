import { apiRequest } from './client';
import type { UserPosition, UserRole, UserStatus, UserSummary } from './auth';

export interface DepartmentSummary {
  id: string;
  code: string;
  name: string;
}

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
  departmentCode: string;
  position: UserPosition;
  role?: UserRole;
}

export interface UpdateUserPayload {
  name?: string;
  departmentCode?: string;
  position?: UserPosition;
  role?: UserRole;
  status?: UserStatus;
}

export function listDepartments(): Promise<DepartmentSummary[]> {
  return apiRequest<DepartmentSummary[]>('/api/v1/departments');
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
