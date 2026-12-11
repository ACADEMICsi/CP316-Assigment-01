export interface ApiErrorResponse {
  timestamp?: string;
  status: number;
  error: string;
  message: string;
  path?: string;
  fieldErrors?: Record<string, string>;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// Access token stays in memory only (never localStorage or sessionStorage).
let inMemoryAccessToken: string | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerRefreshHandler(handler: (() => Promise<string | null>) | null): void {
  refreshHandler = handler;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export function getApiOrigin(): string {
  const configured = API_BASE_URL.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (window.location.origin.includes(':5173')) {
    return 'http://localhost:8080';
  }
  if (window.location.hostname.startsWith('app.')) {
    return `${window.location.protocol}//api.${window.location.hostname.slice(4)}`;
  }
  return window.location.origin;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, skipRefreshRetry = false, ...init } = options;

  const execute = async (tokenOverride?: string | null): Promise<Response> => {
    const headers = new Headers(init.headers);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const token = tokenOverride !== undefined ? tokenOverride : inMemoryAccessToken;
    if (!skipAuth && token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
  };

  let response = await execute();

  if (response.status === 401 && !skipAuth && !skipRefreshRetry && refreshHandler) {
    const newToken = await refreshHandler();
    if (newToken) {
      response = await execute(newToken);
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let fieldErrors: Record<string, string> | undefined;
    try {
      const err = (await response.json()) as Partial<ApiErrorResponse>;
      if (err.message) message = err.message;
      fieldErrors = err.fieldErrors;
    } catch {
      // Keep fallback message when response is not JSON.
    }
    throw new ApiError(message, response.status, fieldErrors);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
