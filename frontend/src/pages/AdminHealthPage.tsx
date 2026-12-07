import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowsClockwise,
  CheckCircle,
  WarningCircle,
} from '@phosphor-icons/react';
import { listNotificationDeliveries, type NotificationDelivery } from '../api/access';
import { ApiError } from '../api/client';
import {
  formatDateTime,
  listDocuments,
  rescanDocument,
  retryExtractionDocument,
  type DocumentRecord,
} from '../api/documents';
import {
  getComponentHealth,
  listPendingExtractionDocuments,
  retryAllFailedDeliveries,
  retryNotificationDelivery,
  retryPendingExtractions,
  retryPendingScans,
  type SystemHealthResponse,
} from '../api/operations';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

export function AdminHealthPage() {
  const { isDark } = useTheme();

  const [health, setHealth] = useState<SystemHealthResponse | null>(null);
  const [pendingScans, setPendingScans] = useState<DocumentRecord[]>([]);
  const [pendingExtractions, setPendingExtractions] = useState<DocumentRecord[]>([]);
  const [failedDeliveries, setFailedDeliveries] = useState<NotificationDelivery[]>([]);

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, scanDocs, extractDocs, deliveries] = await Promise.all([
        getComponentHealth(),
        listDocuments({ status: 'PENDING_SCAN' }),
        listPendingExtractionDocuments(),
        listNotificationDeliveries(),
      ]);
      setHealth(healthRes);
      setPendingScans(scanDocs);
      setPendingExtractions(extractDocs);
      setFailedDeliveries(deliveries.filter((d) => d.status === 'FAILED'));
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load component health');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function runAction(key: string, fn: () => Promise<string>) {
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      const message = await fn();
      setNotice(message);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Retry operation failed');
    } finally {
      setBusyKey(null);
    }
  }

  const surface = isDark
    ? 'border-[#262626] bg-[#141414] text-white'
    : 'border-[#ebebeb] bg-white text-[#222222]';
  const muted = isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]';
  const subtleBtn = isDark
    ? 'border-[#333333] bg-[#1c1c1c] text-white hover:bg-[#262626]'
    : 'border-[#dddddd] bg-white text-[#222222] hover:bg-[#faf9f7]';

  const upCount = health?.components.filter((c) => c.status === 'UP').length ?? 0;
  const totalCount = health?.components.length ?? 6;

  return (
    <AppShell
      title="Health & Retries"
      eyebrow="Operations"
      description="Live status probes for all six integrated services and recovery controls for pending scans, extractions, and failed notifications."
      actions={
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading || busyKey !== null}
          className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${subtleBtn}`}
        >
          <ArrowsClockwise size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          Re-check services
        </button>
      }
    >
      <div className="space-y-6">
        {notice && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              isDark
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {notice}
          </div>
        )}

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

        {/* Overall summary bar */}
        <section className={`rounded-xl border p-5 ${surface}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {health?.overallStatus === 'UP' ? (
                <CheckCircle size={22} weight="fill" className="text-emerald-500" aria-hidden="true" />
              ) : (
                <WarningCircle size={22} weight="fill" className="text-amber-500" aria-hidden="true" />
              )}
              <div>
                <h2 className="text-sm font-semibold">
                  {loading
                    ? 'Probing integrated components...'
                    : health?.overallStatus === 'UP'
                    ? 'All 6 core services operational'
                    : `Degraded: ${upCount} of ${totalCount} services reachable`}
                </h2>
                <p className={`mt-0.5 text-xs ${muted}`}>
                  {health ? `Last checked ${formatDateTime(health.checkedAt)}` : 'Checking live probes'}
                </p>
              </div>
            </div>

            {health && (
              <div className="flex flex-wrap gap-4 text-xs tabular-nums">
                <div>
                  <span className={muted}>Pending scans: </span>
                  <span className="font-semibold">{health.retryQueue.pendingScanCount}</span>
                </div>
                <div>
                  <span className={muted}>Pending extractions: </span>
                  <span className="font-semibold">{health.retryQueue.pendingExtractionCount}</span>
                </div>
                <div>
                  <span className={muted}>Failed deliveries: </span>
                  <span className="font-semibold">{health.retryQueue.failedDeliveryCount}</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 6-Component Grid */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(health?.components ?? []).map((component) => {
            const isUp = component.status === 'UP';
            return (
              <article key={component.key} className={`rounded-xl border p-4 ${surface}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className={`text-[11px] font-medium ${muted}`}>{component.category}</p>
                    <h3 className="mt-0.5 text-sm font-semibold">{component.name}</h3>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                      isUp
                        ? isDark
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : isDark
                        ? 'border-red-500/35 bg-red-500/15 text-red-300'
                        : 'border-red-200 bg-red-50 text-red-700'
                    }`}
                  >
                    {component.status}
                  </span>
                </div>

                <p className={`mt-3 text-xs leading-relaxed ${muted}`}>{component.detail}</p>

                <div
                  className={`mt-3 flex items-center justify-between border-t pt-2.5 font-mono text-[11px] tabular-nums ${
                    isDark ? 'border-[#262626] text-[#a1a1aa]' : 'border-[#f1f1f1] text-[#6a6a6a]'
                  }`}
                >
                  <span className="truncate" title={component.target}>
                    {component.target}
                  </span>
                  <span>{component.latencyMs} ms</span>
                </div>
              </article>
            );
          })}
        </section>

        {/* Retry Queue 1: Pending Scans */}
        <section className={`overflow-hidden rounded-xl border ${surface}`}>
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${
              isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
            }`}
          >
            <div>
              <h2 className="text-sm font-semibold">Pending Malware Scans ({pendingScans.length})</h2>
              <p className={`text-xs ${muted}`}>
                Quarantined documents waiting for ClamAV verification.
              </p>
            </div>
            {pendingScans.length > 0 && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runAction('batch-scans', async () => {
                    const res = await retryPendingScans();
                    return `Rescanned ${res.attempted} document(s): ${res.succeeded} resolved, ${res.failed} still pending.`;
                  })
                }
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 ${subtleBtn}`}
              >
                <ArrowsClockwise size={13} aria-hidden="true" />
                Retry all scans
              </button>
            )}
          </div>
          {pendingScans.length === 0 ? (
            <p className={`px-5 py-4 text-xs ${muted}`}>No quarantined documents awaiting scan retry.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={isDark ? 'bg-[#1a1a1a] text-[#a1a1aa]' : 'bg-[#faf9f7] text-[#6a6a6a]'}>
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Reference</th>
                    <th className="px-4 py-2.5 font-semibold">File</th>
                    <th className="px-4 py-2.5 font-semibold">Collection</th>
                    <th className="px-4 py-2.5 font-semibold">Uploaded</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                  {pendingScans.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-4 py-3 font-mono">
                        <Link
                          to={`/documents/${doc.id}`}
                          className={`underline underline-offset-2 ${
                            isDark ? 'text-white hover:text-[#d4d4d8]' : 'text-[#111827] hover:text-black'
                          }`}
                        >
                          {doc.referenceCode}
                        </Link>
                      </td>
                      <td className="max-w-60 truncate px-4 py-3">{doc.originalFileName}</td>
                      <td className="px-4 py-3">{doc.collectionName || doc.collectionCode}</td>
                      <td className={`whitespace-nowrap px-4 py-3 ${muted}`}>{formatDateTime(doc.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void runAction(`scan-${doc.id}`, async () => {
                              const updated = await rescanDocument(doc.id);
                              return `${updated.referenceCode} rescan status: ${updated.status}.`;
                            })
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50 ${subtleBtn}`}
                        >
                          {busyKey === `scan-${doc.id}` ? 'Scanning...' : 'Rescan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Retry Queue 2: Pending Text Extractions */}
        <section className={`overflow-hidden rounded-xl border ${surface}`}>
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${
              isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
            }`}
          >
            <div>
              <h2 className="text-sm font-semibold">
                Pending Text Extractions ({pendingExtractions.length})
              </h2>
              <p className={`text-xs ${muted}`}>
                Accepted documents whose Apache Tika or Tesseract OCR extraction needs retry.
              </p>
            </div>
            {pendingExtractions.length > 0 && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runAction('batch-extract', async () => {
                    const res = await retryPendingExtractions();
                    return `Retried ${res.attempted} extraction(s): ${res.succeeded} extracted, ${res.failed} still pending.`;
                  })
                }
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 ${subtleBtn}`}
              >
                <ArrowsClockwise size={13} aria-hidden="true" />
                Retry all extractions
              </button>
            )}
          </div>
          {pendingExtractions.length === 0 ? (
            <p className={`px-5 py-4 text-xs ${muted}`}>All accepted documents have completed text extraction.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={isDark ? 'bg-[#1a1a1a] text-[#a1a1aa]' : 'bg-[#faf9f7] text-[#6a6a6a]'}>
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Reference</th>
                    <th className="px-4 py-2.5 font-semibold">File</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">Updated</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                  {pendingExtractions.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-4 py-3 font-mono">
                        <Link
                          to={`/documents/${doc.id}`}
                          className={`underline underline-offset-2 ${
                            isDark ? 'text-white hover:text-[#d4d4d8]' : 'text-[#111827] hover:text-black'
                          }`}
                        >
                          {doc.referenceCode}
                        </Link>
                      </td>
                      <td className="max-w-60 truncate px-4 py-3">{doc.originalFileName}</td>
                      <td className="px-4 py-3 font-mono">{doc.fileExtension}</td>
                      <td className={`whitespace-nowrap px-4 py-3 ${muted}`}>{formatDateTime(doc.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void runAction(`extract-${doc.id}`, async () => {
                              const updated = await retryExtractionDocument(doc.id);
                              return `${updated.referenceCode} extraction method: ${updated.extractionMethod ?? 'PENDING'}.`;
                            })
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50 ${subtleBtn}`}
                        >
                          {busyKey === `extract-${doc.id}` ? 'Extracting...' : 'Retry extract'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Retry Queue 3: Failed Notifications & Webhooks */}
        <section className={`overflow-hidden rounded-xl border ${surface}`}>
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${
              isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
            }`}
          >
            <div>
              <h2 className="text-sm font-semibold">
                Failed Notification & Webhook Deliveries ({failedDeliveries.length})
              </h2>
              <p className={`text-xs ${muted}`}>
                Failed ntfy alerts and signed webhook callbacks available for manual redelivery.
              </p>
            </div>
            {failedDeliveries.length > 0 && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runAction('batch-deliveries', async () => {
                    const res = await retryAllFailedDeliveries();
                    return `Retried ${res.attempted} delivery(ies): ${res.succeeded} sent, ${res.failed} still failed.`;
                  })
                }
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 ${subtleBtn}`}
              >
                <ArrowsClockwise size={13} aria-hidden="true" />
                Retry all failed
              </button>
            )}
          </div>
          {failedDeliveries.length === 0 ? (
            <p className={`px-5 py-4 text-xs ${muted}`}>No failed notification or webhook deliveries.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={isDark ? 'bg-[#1a1a1a] text-[#a1a1aa]' : 'bg-[#faf9f7] text-[#6a6a6a]'}>
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Channel</th>
                    <th className="px-4 py-2.5 font-semibold">Event</th>
                    <th className="px-4 py-2.5 font-semibold">Target</th>
                    <th className="px-4 py-2.5 font-semibold">Attempts</th>
                    <th className="px-4 py-2.5 font-semibold">Error</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                  {failedDeliveries.map((delivery) => (
                    <tr key={delivery.id}>
                      <td className="px-4 py-3 font-mono">{delivery.channel}</td>
                      <td className="px-4 py-3 font-mono">{delivery.eventType}</td>
                      <td className="max-w-52 truncate px-4 py-3" title={delivery.target}>
                        {delivery.target}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{delivery.attemptCount}</td>
                      <td className={`max-w-60 truncate px-4 py-3 ${muted}`} title={delivery.errorMessage ?? ''}>
                        {delivery.errorMessage || (delivery.httpStatus ? `HTTP ${delivery.httpStatus}` : 'Delivery failed')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void runAction(`delivery-${delivery.id}`, async () => {
                              const updated = await retryNotificationDelivery(delivery.id);
                              return `${updated.channel} ${updated.eventType} retry result: ${updated.status} (attempts: ${updated.attemptCount}).`;
                            })
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50 ${subtleBtn}`}
                        >
                          {busyKey === `delivery-${delivery.id}` ? 'Retrying...' : 'Retry'}
                        </button>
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
