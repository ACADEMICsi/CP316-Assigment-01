import { refreshSession } from './auth';
import { apiRequest, getAccessToken, setAccessToken } from './client';

export interface UserNotificationItem {
  id: string;
  eventType: string;
  title: string;
  message: string;
  linkUrl: string | null;
  documentId: string | null;
  senderName: string | null;
  senderDepartment: string | null;
  ntfyDelivered: boolean;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface UserNotificationFeed {
  unreadCount: number;
  notifications: UserNotificationItem[];
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export function listMyNotifications(): Promise<UserNotificationFeed> {
  return apiRequest<UserNotificationFeed>('/api/v1/notifications/me');
}

export function markNotificationRead(id: string): Promise<UserNotificationItem> {
  return apiRequest<UserNotificationItem>(`/api/v1/notifications/${id}/read`, {
    method: 'POST',
  });
}

export function markAllNotificationsRead(): Promise<void> {
  return apiRequest<void>('/api/v1/notifications/read-all', {
    method: 'POST',
  });
}

/**
 * Opens an authenticated Server-Sent Events stream using fetch() so Bearer JWTs
 * stay in headers (never in URLs). Automatically parses incoming `notification` events.
 */
export async function streamMyNotifications(
  signal: AbortSignal,
  onNotification: (item: UserNotificationItem) => void,
  onConnected?: () => void
): Promise<void> {
  const open = (token: string | null) => {
    const headers = new Headers();
    headers.set('Accept', 'text/event-stream');
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(`${API_BASE_URL}/api/v1/notifications/stream`, {
      method: 'GET',
      headers,
      credentials: 'include',
      signal,
    });
  };

  let response = await open(getAccessToken());
  if (response.status === 401 && !signal.aborted) {
    try {
      const refreshed = await refreshSession();
      setAccessToken(refreshed.accessToken);
      response = await open(refreshed.accessToken);
    } catch {
      return;
    }
  }

  if (!response.ok || !response.body) {
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (!signal.aborted) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const rawBlock = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);
      separatorIndex = buffer.indexOf('\n\n');

      let eventName = 'message';
      const dataLines: string[] = [];
      for (const line of rawBlock.split(/\r?\n/)) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (eventName === 'connected') {
        onConnected?.();
      } else if (eventName === 'notification' && dataLines.length > 0) {
        try {
          const parsed = JSON.parse(dataLines.join('\n')) as UserNotificationItem;
          onNotification(parsed);
        } catch {
          // Ignore malformed SSE frame
        }
      }
    }
  }
}
