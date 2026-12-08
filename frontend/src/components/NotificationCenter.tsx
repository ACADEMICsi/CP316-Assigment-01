import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRinging, Check, Checks, X } from '@phosphor-icons/react';
import { formatDateTime } from '../api/documents';
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  streamMyNotifications,
  type UserNotificationItem,
} from '../api/notifications';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../theme/ThemeContext';

export function NotificationCenter() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<UserNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<UserNotificationItem[]>([]);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const loadFeed = useCallback(async () => {
    if (!user || user.role === 'DEVELOPER') return;
    try {
      const feed = await listMyNotifications();
      setItems(feed.notifications);
      setUnreadCount(feed.unreadCount);
      for (const n of feed.notifications) {
        seenIdsRef.current.add(n.id);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [user]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  // Live authenticated SSE subscription backed by per-user ntfy topics
  useEffect(() => {
    if (!user || user.role === 'DEVELOPER') return;
    let active = true;
    let controller: AbortController | null = null;
    let reconnectTimer: number | null = null;

    const handleIncoming = (incoming: UserNotificationItem) => {
      if (seenIdsRef.current.has(incoming.id)) return;
      seenIdsRef.current.add(incoming.id);

      setItems((prev) => [incoming, ...prev].slice(0, 50));
      setUnreadCount((prev) => prev + (incoming.read ? 0 : 1));
      setToasts((prev) => [incoming, ...prev].slice(0, 3));

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== incoming.id));
      }, 9000);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          const popup = new window.Notification(incoming.title, {
            body: incoming.message,
            icon: '/apple-touch-icon.png',
            tag: incoming.id,
          });
          popup.onclick = () => {
            window.focus();
            if (incoming.linkUrl) {
              navigate(incoming.linkUrl);
            }
            popup.close();
          };
        } catch {
          // Ignore browser popup errors
        }
      }
    };

    const connect = async () => {
      if (!active) return;
      controller = new AbortController();
      try {
        await streamMyNotifications(controller.signal, handleIncoming);
      } catch {
        // Reconnect below
      }
      if (active) {
        reconnectTimer = window.setTimeout(() => {
          void loadFeed();
          void connect();
        }, 4000);
      }
    };

    void connect();

    return () => {
      active = false;
      controller?.abort();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
    };
  }, [user, navigate, loadFeed]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  if (!user || user.role === 'DEVELOPER') {
    return null;
  }

  async function handleEnableBrowserPopups() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPerm(result);
    } catch {
      // Ignore
    }
  }

  async function handleOpenItem(item: UserNotificationItem) {
    setOpen(false);
    setToasts((prev) => prev.filter((t) => t.id !== item.id));
    if (!item.read) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, read: true } : x)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        await markNotificationRead(item.id);
      } catch {
        // Keep optimistic state
      }
    }
    if (item.linkUrl) {
      navigate(item.linkUrl);
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      // Keep optimistic state
    }
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            if (!open) void loadFeed();
          }}
          aria-label="Open notifications"
          className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            isDark
              ? 'border-[#333333] bg-[#1c1c1c] text-white hover:bg-[#262626]'
              : 'border-[#dddddd] bg-white text-[#222222] hover:bg-[#faf9f7]'
          }`}
        >
          {unreadCount > 0 ? <BellRinging size={17} weight="fill" /> : <Bell size={17} />}
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div
            className={`absolute right-0 z-50 mt-2 w-80 sm:w-96 overflow-hidden rounded-2xl border shadow-xl ${
              isDark
                ? 'border-[#2e2e2e] bg-[#141414] text-white'
                : 'border-[#e5e7eb] bg-white text-[#222222]'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-4 py-3 ${
                isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">Notifications</p>
                <p className={`text-[11px] ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
                  Private alerts delivered via ntfy
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium cursor-pointer ${
                    isDark ? 'text-[#d4d4d8] hover:bg-[#222222]' : 'text-[#595959] hover:bg-[#f4f4f5]'
                  }`}
                >
                  <Checks size={14} />
                  Mark all read
                </button>
              )}
            </div>

            {browserPerm === 'default' && (
              <div
                className={`flex items-center justify-between gap-2 border-b px-4 py-2.5 text-xs ${
                  isDark
                    ? 'border-[#262626] bg-[#1a1a1a] text-[#d4d4d8]'
                    : 'border-[#ebebeb] bg-[#faf9f7] text-[#484848]'
                }`}
              >
                <span>Allow browser popups for instant alerts.</span>
                <button
                  type="button"
                  onClick={() => void handleEnableBrowserPopups()}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    isDark
                      ? 'bg-white text-[#0a0a0a] hover:bg-[#e4e4e7]'
                      : 'bg-[#111827] text-white hover:bg-[#27272a]'
                  }`}
                >
                  Enable
                </button>
              </div>
            )}

            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p
                  className={`px-4 py-8 text-center text-xs ${
                    isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'
                  }`}
                >
                  No notifications yet. Shared files and access request updates appear here.
                </p>
              ) : (
                <ul className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void handleOpenItem(item)}
                        className={`block w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                          !item.read
                            ? isDark
                              ? 'bg-[#1c1c1c] hover:bg-[#242424]'
                              : 'bg-[#faf9f7] hover:bg-[#f2f1ee]'
                            : isDark
                            ? 'hover:bg-[#1a1a1a]'
                            : 'hover:bg-[#faf9f7]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-semibold">
                            {!item.read && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
                            )}
                            {item.title}
                          </span>
                          <span
                            className={`shrink-0 text-[10px] ${
                              isDark ? 'text-[#8e8e93]' : 'text-[#6a6a6a]'
                            }`}
                          >
                            {formatDateTime(item.createdAt)}
                          </span>
                        </div>
                        <p
                          className={`mt-1 text-xs leading-relaxed ${
                            isDark ? 'text-[#d4d4d8]' : 'text-[#484848]'
                          }`}
                        >
                          {item.message}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live in-app browser popup toasts */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-4 top-4 z-[60] flex w-80 sm:w-96 flex-col gap-2.5"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-xl border p-3.5 shadow-2xl ${
                isDark
                  ? 'border-[#333333] bg-[#141414] text-white'
                  : 'border-[#d4d4d4] bg-white text-[#222222]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRinging size={16} weight="fill" className="shrink-0" />
                  <p className="text-xs font-bold">{toast.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  aria-label="Dismiss notification"
                  className={`rounded p-0.5 cursor-pointer ${
                    isDark ? 'text-[#a1a1aa] hover:text-white' : 'text-[#6a6a6a] hover:text-[#111827]'
                  }`}
                >
                  <X size={14} />
                </button>
              </div>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  isDark ? 'text-[#d4d4d8]' : 'text-[#484848]'
                }`}
              >
                {toast.message}
              </p>
              {toast.linkUrl && (
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleOpenItem(toast)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      isDark
                        ? 'bg-white text-[#0a0a0a] hover:bg-[#e4e4e7]'
                        : 'bg-[#111827] text-white hover:bg-[#27272a]'
                    }`}
                  >
                    <Check size={12} weight="bold" />
                    Open
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
