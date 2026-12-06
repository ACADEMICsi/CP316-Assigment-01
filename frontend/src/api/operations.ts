import { apiRequest } from './client';
import type { NotificationDelivery } from './access';
import type { DocumentRecord } from './documents';

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  documentId: string | null;
  details: string | null;
  createdAt: string;
}

export interface ComponentHealthStatus {
  key: string;
  name: string;
  category: string;
  target: string;
  status: 'UP' | 'DOWN';
  latencyMs: number;
  detail: string;
}

export interface RetryQueueSummary {
  pendingScanCount: number;
  pendingExtractionCount: number;
  failedDeliveryCount: number;
}

export interface SystemHealthResponse {
  overallStatus: 'UP' | 'DEGRADED';
  service: string;
  checkedAt: string;
  components: ComponentHealthStatus[];
  retryQueue: RetryQueueSummary;
}

export interface BatchRetryResponse {
  attempted: number;
  succeeded: number;
  failed: number;
}

export function listAuditLogs(params?: {
  action?: string;
  actor?: string;
  documentId?: string;
  q?: string;
  limit?: number;
}): Promise<AuditLogEntry[]> {
  const search = new URLSearchParams();
  if (params?.action?.trim()) search.set('action', params.action.trim());
  if (params?.actor?.trim()) search.set('actor', params.actor.trim());
  if (params?.documentId?.trim()) search.set('documentId', params.documentId.trim());
  if (params?.q?.trim()) search.set('q', params.q.trim());
  if (params?.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiRequest<AuditLogEntry[]>(`/api/v1/audit-logs${qs ? `?${qs}` : ''}`);
}

export function listAuditActions(): Promise<string[]> {
  return apiRequest<string[]>('/api/v1/audit-logs/actions');
}

export function getComponentHealth(): Promise<SystemHealthResponse> {
  return apiRequest<SystemHealthResponse>('/api/v1/health/components');
}

export function listPendingExtractionDocuments(): Promise<DocumentRecord[]> {
  return apiRequest<DocumentRecord[]>('/api/v1/documents/pending-extraction');
}

export function retryPendingScans(): Promise<BatchRetryResponse> {
  return apiRequest<BatchRetryResponse>('/api/v1/documents/retry-pending-scans', {
    method: 'POST',
  });
}

export function retryPendingExtractions(): Promise<BatchRetryResponse> {
  return apiRequest<BatchRetryResponse>('/api/v1/documents/retry-pending-extractions', {
    method: 'POST',
  });
}

export function retryNotificationDelivery(id: string): Promise<NotificationDelivery> {
  return apiRequest<NotificationDelivery>(`/api/v1/notifications/deliveries/${id}/retry`, {
    method: 'POST',
  });
}

export function retryAllFailedDeliveries(): Promise<BatchRetryResponse> {
  return apiRequest<BatchRetryResponse>('/api/v1/notifications/deliveries/retry-failed', {
    method: 'POST',
  });
}
