import { apiRequest } from './client';

export interface BackendHealth {
  status: string;
  service: string;
  timestamp: string;
}

export function getBackendHealth(): Promise<BackendHealth> {
  return apiRequest<BackendHealth>('/api/v1/health');
}
