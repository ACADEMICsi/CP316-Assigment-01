import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowsClockwise,
  MagnifyingGlass,
  X,
} from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import { formatDateTime } from '../api/documents';
import {
  listAuditActions,
  listAuditLogs,
  type AuditLogEntry,
} from '../api/operations';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

function actionBadgeTone(action: string, dark: boolean): string {
  const upper = action.toUpperCase();
  if (
    upper.includes('REJECT') ||
    upper.includes('FAIL') ||
    upper.includes('REVOKE') ||
    upper.includes('DELETE') ||
    upper.includes('LOCKED')
  ) {
    return dark
      ? 'border-red-500/35 bg-red-500/15 text-red-300'
      : 'border-red-200 bg-red-50 text-red-700';
  }
  if (
    upper.includes('PENDING') ||
    upper.includes('QUARANTINE') ||
    upper.includes('RETRY') ||
    upper.includes('RESET')
  ) {
    return dark
      ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
      : 'border-amber-200 bg-amber-50 text-amber-800';
  }
  if (
    upper.includes('ACCEPT') ||
    upper.includes('SENT') ||
    upper.includes('APPROV') ||
    upper.includes('CREAT')
  ) {
    return dark
      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
      : 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  return dark
    ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]'
    : 'border-slate-200 bg-slate-50 text-slate-700';
}

export function AdminAuditLogsPage() {
  const { isDark } = useTheme();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedAction, setSelectedAction] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [limit, setLimit] = useState(100);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [entries, actionList] = await Promise.all([
        listAuditLogs({
          action: selectedAction || undefined,
          actor: actorFilter || undefined,
          q: searchQuery || undefined,
          limit,
        }),
        listAuditActions(),
      ]);
      setLogs(entries);
      setActions(actionList);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [selectedAction, actorFilter, searchQuery, limit]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const hasFilters = Boolean(selectedAction || actorFilter.trim() || searchQuery.trim());

  const surface = isDark
    ? 'border-[#262626] bg-[#141414] text-white'
    : 'border-[#ebebeb] bg-white text-[#222222]';
  const muted = isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]';
  const inputStyle = isDark
    ? 'border-[#333333] bg-[#0e0e0e] text-white placeholder:text-[#71717a] focus:border-[#a1a1aa]'
    : 'border-[#d4d4d4] bg-white text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827]';

  function handleClear() {
    setSelectedAction('');
    setActorFilter('');
    setSearchQuery('');
  }

  return (
    <AppShell
      title="Audit Logs"
      eyebrow="Operations"
      description="Immutable record of authentication, access grants, document scans, links, and notification deliveries."
      actions={
        <button
          type="button"
          onClick={() => void loadLogs()}
          disabled={loading}
          className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'border-[#333333] bg-[#1c1c1c] text-white hover:bg-[#262626]'
              : 'border-[#dddddd] bg-white text-[#222222] hover:bg-[#faf9f7]'
          }`}
        >
          <ArrowsClockwise size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          Refresh
        </button>
      }
    >
      <div className="space-y-5">
        <section className={`rounded-xl border p-4 ${surface}`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <MagnifyingGlass
                size={15}
                className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${muted}`}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search details, action, or actor..."
                className={`h-9 w-full rounded-lg border pl-9 pr-3 text-xs outline-none ${inputStyle}`}
              />
            </div>

            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              aria-label="Filter by action"
              className={`h-9 w-full rounded-lg border px-3 text-xs outline-none ${inputStyle}`}
            >
              <option value="">All actions</option>
              {actions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              placeholder="Filter by actor (email or system)"
              className={`h-9 w-full rounded-lg border px-3 text-xs outline-none ${inputStyle}`}
            />

            <div className="flex items-center gap-2">
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                aria-label="Row limit"
                className={`h-9 flex-1 rounded-lg border px-3 text-xs outline-none ${inputStyle}`}
              >
                <option value={50}>Latest 50</option>
                <option value={100}>Latest 100</option>
                <option value={200}>Latest 200</option>
              </select>
              {hasFilters && (
                <button
                  type="button"
                  onClick={handleClear}
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                    isDark
                      ? 'border-[#333333] text-[#d4d4d8] hover:bg-[#1c1c1c]'
                      : 'border-[#dddddd] text-[#595959] hover:bg-[#faf9f7]'
                  }`}
                >
                  <X size={13} aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>
        </section>

        {error && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              isDark
                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                : 'border-red-300 bg-red-50 text-red-800'
            }`}
          >
            {error}
          </div>
        )}

        <section className={`overflow-hidden rounded-xl border ${surface}`}>
          <div
            className={`flex items-center justify-between border-b px-5 py-3.5 ${
              isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
            }`}
          >
            <h2 className="text-sm font-semibold">Audit Trail</h2>
            <span className={`text-xs tabular-nums ${muted}`}>
              {loading ? 'Loading...' : `${logs.length} event${logs.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {loading ? (
            <div className={`px-5 py-10 text-center text-sm ${muted}`}>Loading audit log entries...</div>
          ) : logs.length === 0 ? (
            <div className={`px-5 py-10 text-center text-sm ${muted}`}>
              No audit entries match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead
                  className={
                    isDark ? 'bg-[#1a1a1a] text-[#a1a1aa]' : 'bg-[#faf9f7] text-[#6a6a6a]'
                  }
                >
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-2.5 font-semibold">Action</th>
                    <th className="px-4 py-2.5 font-semibold">Actor</th>
                    <th className="px-4 py-2.5 font-semibold">Document</th>
                    <th className="px-4 py-2.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                  {logs.map((entry) => (
                    <tr
                      key={entry.id}
                      className={isDark ? 'hover:bg-[#1c1c1c]/70' : 'hover:bg-[#faf9f7]'}
                    >
                      <td className={`whitespace-nowrap px-4 py-3 font-mono tabular-nums ${muted}`}>
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${actionBadgeTone(
                            entry.action,
                            isDark
                          )}`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="max-w-52 truncate px-4 py-3 font-medium" title={entry.actor}>
                        {entry.actor}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono">
                        {entry.documentId ? (
                          <Link
                            to={`/documents/${entry.documentId}`}
                            className={`underline underline-offset-2 ${
                              isDark ? 'text-white hover:text-[#d4d4d8]' : 'text-[#111827] hover:text-black'
                            }`}
                          >
                            {entry.documentId.slice(0, 8)}...
                          </Link>
                        ) : (
                          <span className={muted}>-</span>
                        )}
                      </td>
                      <td className={`max-w-md px-4 py-3 leading-relaxed ${muted}`}>
                        {entry.details || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
