import { apiRequest } from './client';

export type AccessPermission = 'SUBMIT' | 'READ' | 'MANAGE';
export type PrincipalType = 'USER' | 'GROUP' | 'API_CLIENT';
export type SystemRegistrationStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PARTIALLY_APPROVED'
  | 'REJECTED'
  | 'ACTIVATED';
export type GrantDecisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApiClientStatus = 'ACTIVE' | 'REVOKED';

export interface CollectionSummary {
  id: string;
  code: string;
  name: string;
  description: string | null;
  ownerDepartmentId: string | null;
  ownerDepartmentCode: string | null;
  ownerDepartmentName: string | null;
  subjectCanView: boolean;
  sandbox: boolean;
  callerPermissions: AccessPermission[];
  createdAt: string;
}

export interface GroupMemberSummary {
  userId: string;
  name: string;
  email: string;
  department: string | null;
  position: string | null;
  automatic: boolean;
}

export interface GroupSummary {
  id: string;
  code: string;
  name: string;
  description: string | null;
  departmentId: string | null;
  departmentCode: string | null;
  departmentName: string | null;
  defaultPosition: string | null;
  memberCount: number;
  members: GroupMemberSummary[];
  createdAt: string;
}

export interface GrantSummary {
  id: string;
  principalType: PrincipalType;
  principalId: string;
  principalLabel: string;
  collectionId: string;
  collectionCode: string;
  collectionName: string;
  permission: AccessPermission;
  expiresAt: string | null;
  active: boolean;
  grantedByUserId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface RegistrationGrantSummary {
  id: string;
  collectionId: string;
  collectionCode: string;
  collectionName: string;
  permission: AccessPermission;
  decision: GrantDecisionStatus;
  decidedByUserId: string | null;
  decidedByName: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  callerCanDecide: boolean;
}

export interface RegistrationSummary {
  id: string;
  systemName: string;
  owningDepartmentId: string;
  owningDepartmentCode: string | null;
  owningDepartmentName: string | null;
  responsiblePersonName: string;
  responsiblePersonEmail: string;
  purpose: string;
  webhookUrl: string | null;
  requestedByUserId: string;
  requestedByName: string;
  status: SystemRegistrationStatus;
  grants: RegistrationGrantSummary[];
  callerCanActivate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientGrantSummary {
  grantId: string;
  collectionId: string;
  collectionCode: string;
  collectionName: string;
  sandbox: boolean;
  permission: AccessPermission;
  expiresAt: string | null;
}

export interface ApiClientSummary {
  id: string;
  registrationId: string | null;
  name: string;
  owningDepartmentId: string;
  owningDepartmentCode: string | null;
  owningDepartmentName: string | null;
  responsiblePersonName: string;
  responsiblePersonEmail: string;
  purpose: string | null;
  webhookUrl: string | null;
  keyPrefix: string;
  status: ApiClientStatus;
  expiresAt: string;
  expired: boolean;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
  grants: ClientGrantSummary[];
}

export interface IssuedApiKeyResponse {
  client: ApiClientSummary;
  apiKey: string;
  webhookSecret?: string | null;
  notice: string;
  developerSetupUrl?: string | null;
  developerEmailSent?: boolean | null;
  developerEmailStatus?: string | null;
}

export interface NotificationDelivery {
  id: string;
  channel: 'NTFY' | 'WEBHOOK';
  documentId: string;
  apiClientId: string | null;
  target: string;
  eventType: string;
  status: 'SENT' | 'FAILED';
  httpStatus: number | null;
  errorMessage: string | null;
  attemptCount: number;
  createdAt: string;
}

export interface PublicOption {
  code: string;
  name: string;
  description: string | null;
}

export interface DeveloperPublicOptions {
  departments: PublicOption[];
  collections: PublicOption[];
}

export interface DeveloperApplicationResponse {
  registrationId: string;
  systemName: string;
  developerEmail: string;
  status: SystemRegistrationStatus;
  message: string;
}

export interface DeveloperAccountSummary {
  id: string;
  name: string;
  email: string;
  organizationName: string | null;
  status: string;
  activeSystemsCount: number;
  totalSystemsCount: number;
  createdAt: string;
}

export function listCollections(): Promise<CollectionSummary[]> {
  return apiRequest<CollectionSummary[]>('/api/v1/collections');
}

export function createCollection(payload: {
  code: string;
  name: string;
  description?: string;
  ownerDepartmentCode?: string;
  subjectCanView: boolean;
}): Promise<CollectionSummary> {
  return apiRequest<CollectionSummary>('/api/v1/collections', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCollection(
  id: string,
  payload: { name?: string; description?: string; subjectCanView?: boolean }
): Promise<CollectionSummary> {
  return apiRequest<CollectionSummary>(`/api/v1/collections/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function listGroups(): Promise<GroupSummary[]> {
  return apiRequest<GroupSummary[]>('/api/v1/groups');
}

export function createGroup(payload: {
  code: string;
  name: string;
  description?: string;
  departmentCode?: string;
}): Promise<GroupSummary> {
  return apiRequest<GroupSummary>('/api/v1/groups', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function addGroupMember(groupId: string, userId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/groups/${groupId}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export function removeGroupMember(groupId: string, userId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/groups/${groupId}/members/${userId}`, {
    method: 'DELETE',
  });
}

export function listGrants(params?: {
  collectionId?: string;
  principalType?: PrincipalType;
}): Promise<GrantSummary[]> {
  const qs = new URLSearchParams();
  if (params?.collectionId) qs.set('collectionId', params.collectionId);
  if (params?.principalType) qs.set('principalType', params.principalType);
  const query = qs.toString();
  return apiRequest<GrantSummary[]>(`/api/v1/grants${query ? `?${query}` : ''}`);
}

export function createGrant(payload: {
  principalType: PrincipalType;
  principalId: string;
  collectionId: string;
  permission: AccessPermission;
  expiresAt?: string | null;
  reason?: string;
}): Promise<GrantSummary> {
  return apiRequest<GrantSummary>('/api/v1/grants', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function revokeGrant(grantId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/grants/${grantId}`, {
    method: 'DELETE',
  });
}

export function listSystemRegistrations(): Promise<RegistrationSummary[]> {
  return apiRequest<RegistrationSummary[]>('/api/v1/system-registrations');
}

export function createSystemRegistration(payload: {
  systemName: string;
  owningDepartmentCode: string;
  responsiblePersonName: string;
  responsiblePersonEmail: string;
  purpose: string;
  webhookUrl?: string;
  requestedGrants: Array<{ collectionCode: string; permission: AccessPermission }>;
}): Promise<RegistrationSummary> {
  return apiRequest<RegistrationSummary>('/api/v1/system-registrations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function decideSystemRegistration(
  registrationId: string,
  decisions: Array<{ requestGrantId: string; decision: 'APPROVED' | 'REJECTED'; note?: string }>
): Promise<RegistrationSummary> {
  return apiRequest<RegistrationSummary>(`/api/v1/system-registrations/${registrationId}/approve`, {
    method: 'POST',
    body: JSON.stringify({ decisions }),
  });
}

export function activateSystemRegistration(
  registrationId: string,
  payload?: { expiresInDays?: number; includeSandbox?: boolean }
): Promise<IssuedApiKeyResponse> {
  return apiRequest<IssuedApiKeyResponse>(`/api/v1/system-registrations/${registrationId}/activate`, {
    method: 'POST',
    body: JSON.stringify(payload ?? { expiresInDays: 90, includeSandbox: true }),
  });
}

export function listApiClients(): Promise<ApiClientSummary[]> {
  return apiRequest<ApiClientSummary[]>('/api/v1/api-clients');
}

export function listNotificationDeliveries(): Promise<NotificationDelivery[]> {
  return apiRequest<NotificationDelivery[]>('/api/v1/notifications/deliveries');
}

export function rotateApiClientKey(
  clientId: string,
  expiresInDays = 90
): Promise<IssuedApiKeyResponse> {
  return apiRequest<IssuedApiKeyResponse>(`/api/v1/api-clients/${clientId}/rotate`, {
    method: 'POST',
    body: JSON.stringify({ expiresInDays }),
  });
}

export function revokeApiClient(clientId: string): Promise<ApiClientSummary> {
  return apiRequest<ApiClientSummary>(`/api/v1/api-clients/${clientId}/revoke`, {
    method: 'POST',
  });
}

// --- Public Developer Application ---

export function getPublicDeveloperOptions(): Promise<DeveloperPublicOptions> {
  return apiRequest<DeveloperPublicOptions>('/api/v1/developers/options', {
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export function applyAsDeveloper(payload: {
  developerName: string;
  email: string;
  organizationName?: string;
  systemName: string;
  owningDepartmentCode: string;
  purpose: string;
  webhookUrl?: string;
  requestedGrants: Array<{ collectionCode: string; permission: AccessPermission }>;
}): Promise<DeveloperApplicationResponse> {
  return apiRequest<DeveloperApplicationResponse>('/api/v1/developers/apply', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

// --- Developer Portal (ROLE_DEVELOPER) ---

export function listMyDeveloperClients(): Promise<ApiClientSummary[]> {
  return apiRequest<ApiClientSummary[]>('/api/v1/developer/clients');
}

export function listMyWebhookDeliveries(): Promise<NotificationDelivery[]> {
  return apiRequest<NotificationDelivery[]>('/api/v1/developer/deliveries');
}

export function rotateMyDeveloperClientKey(
  clientId: string,
  expiresInDays = 90
): Promise<IssuedApiKeyResponse> {
  return apiRequest<IssuedApiKeyResponse>(`/api/v1/developer/clients/${clientId}/rotate`, {
    method: 'POST',
    body: JSON.stringify({ expiresInDays }),
  });
}

export function revokeMyDeveloperClient(clientId: string): Promise<ApiClientSummary> {
  return apiRequest<ApiClientSummary>(`/api/v1/developer/clients/${clientId}/revoke`, {
    method: 'POST',
  });
}

export function listMyDeveloperRegistrations(): Promise<RegistrationSummary[]> {
  return apiRequest<RegistrationSummary[]>('/api/v1/developer/registrations');
}

export function registerAdditionalDeveloperSystem(payload: {
  systemName: string;
  owningDepartmentCode: string;
  purpose: string;
  webhookUrl?: string;
  requestedGrants: Array<{ collectionCode: string; permission: AccessPermission }>;
}): Promise<RegistrationSummary> {
  return apiRequest<RegistrationSummary>('/api/v1/developer/registrations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// --- Admin Developer Account Governance ---

export function listDeveloperAccounts(): Promise<DeveloperAccountSummary[]> {
  return apiRequest<DeveloperAccountSummary[]>('/api/v1/developers');
}

export function deleteDeveloperAccount(developerId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/developers/${developerId}`, {
    method: 'DELETE',
  });
}

// --- Cross-Department Collection Access Requests (Department Heads) ---

export type AccessRequestStatus = 'PENDING' | 'APPROVED' | 'DENIED';
export type AccessRequestScope = 'SELF' | 'DEPARTMENT';

export interface AccessRequestSummary {
  id: string;
  requesterUserId: string;
  requesterName: string;
  requesterEmail: string;
  requesterDepartmentName: string | null;
  collectionId: string;
  collectionCode: string;
  collectionName: string;
  ownerDepartmentName: string | null;
  permission: AccessPermission;
  targetScope: AccessRequestScope;
  reason: string;
  expiresAt: string | null;
  status: AccessRequestStatus;
  decidedByName: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  direction: 'INCOMING' | 'OUTGOING' | 'BOTH';
  callerCanDecide: boolean;
}

export function listAccessRequests(): Promise<AccessRequestSummary[]> {
  return apiRequest<AccessRequestSummary[]>('/api/v1/access-requests');
}

export function createAccessRequest(payload: {
  collectionId: string;
  permission: 'READ' | 'SUBMIT';
  targetScope: AccessRequestScope;
  reason: string;
  expiresAt?: string | null;
}): Promise<AccessRequestSummary> {
  return apiRequest<AccessRequestSummary>('/api/v1/access-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function decideAccessRequest(
  requestId: string,
  payload: { decision: 'APPROVED' | 'DENIED'; decisionNote?: string }
): Promise<AccessRequestSummary> {
  return apiRequest<AccessRequestSummary>(`/api/v1/access-requests/${requestId}/decision`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
