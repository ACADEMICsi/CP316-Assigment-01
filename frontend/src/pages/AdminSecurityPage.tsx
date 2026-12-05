import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowsClockwise,
  CheckCircle,
  FileText,
  MagnifyingGlass,
  ShieldWarning,
  Warning,
} from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import {
  formatBytes,
  formatDateTime,
  listDocuments,
  rescanDocument,
  type DocumentRecord,
  type ScanStatus,
} from '../api/documents';
import { ClamAvPipelineIllustration, QuarantineTimelineChart } from '../components/AdminVisuals';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

type VerdictFilter = 'ALL' | 'CLEAN' | 'PENDING' | 'INFECTED';

export function AdminSecurityPage() {
  const { isDark } = useTheme();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rescanningId, setRescanningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('ALL');
  const [search, setSearch] = useState('');

  const loadDocs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const rows = await listDocuments();
      setDocs(rows);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load ClamAV scan records');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDocs(false);
  }, [loadDocs]);

  async function handleRescan(doc: DocumentRecord) {
    setRescanningId(doc.id);
    try {
      const updated = await rescanDocument(doc.id);
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Rescan failed');
    } finally {
      setRescanningId(null);
    }
  }

  const cleanCount = docs.filter((d) => d.scanStatus === 'CLEAN').length;
  const infectedCount = docs.filter((d) => d.scanStatus === 'INFECTED').length;
  const pendingCount = docs.filter((d) => d.status === 'PENDING_SCAN').length;

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((doc) => {
      if (verdictFilter === 'CLEAN' && doc.scanStatus !== 'CLEAN') return false;
      if (verdictFilter === 'PENDING' && doc.status !== 'PENDING_SCAN') return false;
      if (verdictFilter === 'INFECTED' && doc.scanStatus !== 'INFECTED') return false;

      if (
        q &&
        !doc.originalFileName.toLowerCase().includes(q) &&
        !doc.referenceCode.toLowerCase().includes(q) &&
        !doc.ownerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [docs, verdictFilter, search]);

  function getScanBadgeClass(scanStatus: ScanStatus): string {
    if (scanStatus === 'CLEAN') {
      return isDark
        ? 'border-emerald-500/35 bg-emerald-500/15 text-[#4ade80]'
        : 'border-emerald-200 bg-emerald-50 text-[#15803d]';
    }
    if (scanStatus === 'INFECTED') {
      return isDark
        ? 'border-red-500/35 bg-red-500/15 text-[#f87171]'
        : 'border-red-200 bg-red-50 text-[#dc2626]';
    }
    return isDark
      ? 'border-amber-500/35 bg-amber-500/15 text-[#fbbf24]'
      : 'border-amber-200 bg-amber-50 text-[#b45309]';
  }

  const cleanPct = docs.length > 0 ? Math.round((cleanCount / docs.length) * 100) : 0;
  const cardClass = isDark ? 'sdss-admin-card' : 'sdss-glass-card';
  const bezelClass = isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel';
  const secondaryBtn = isDark ? 'sdss-btn-3d-ink' : 'sdss-btn-3d-secondary';

  return (
    <AppShell
      eyebrow="ClamAV Security Telemetry"
      title="Quarantine and ClamAV monitor"
      description="Inspect TCP INSTREAM scan verdicts, purged malware submissions, and retry PENDING_SCAN quarantine holds."
      actions={
        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => loadDocs(true)}
          className="sdss-btn-3d h-10 px-4 text-xs"
        >
          <ArrowsClockwise size={15} weight="bold" className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh telemetry'}
        </button>
      }
    >
      <div className="sdss-launch space-y-6">
        {error && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              isDark
                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                : 'border-red-200 bg-red-50 text-[#dc2626]'
            }`}
          >
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Total inspected
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-blue-500/30 bg-blue-500/15 text-[#60a5fa]'
                    : 'border-blue-200 bg-blue-50 text-[#2563eb]'
                }`}
              >
                <FileText size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {docs.length}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              TCP INSTREAM submissions
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Clean verified files
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-[#4ade80]'
                    : 'border-emerald-200 bg-emerald-50 text-[#16a34a]'
                }`}
              >
                <CheckCircle size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {cleanCount}
            </p>
            <p className={`mt-1 text-xs tabular-nums ${isDark ? 'text-emerald-400/90' : 'text-[#16a34a]'}`}>
              {cleanPct}% promoted to uploads/
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Quarantined holds
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-amber-500/30 bg-amber-500/15 text-[#fbbf24]'
                    : 'border-amber-200 bg-amber-50 text-[#d97706]'
                }`}
              >
                <Warning size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-[#fbbf24]' : 'text-[#d97706]'}`}>
              {pendingCount}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Downloads blocked until rescanned
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Rejected threats
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-red-500/30 bg-red-500/15 text-[#f87171]'
                    : 'border-red-200 bg-red-50 text-[#dc2626]'
                }`}
              >
                <ShieldWarning size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-[#f87171]' : 'text-[#dc2626]'}`}>
              {infectedCount}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Purged immediately from disk
            </p>
          </div>
        </div>

        {/* Security Graph & Pipeline Illustration Row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <QuarantineTimelineChart docs={docs} />
          </div>
          <div className="lg:col-span-5">
            <ClamAvPipelineIllustration
              cleanCount={cleanCount}
              pendingCount={pendingCount}
              infectedCount={infectedCount}
            />
          </div>
        </div>

        {/* CleanShot-Framed Scan Audit Table */}
        <div className={bezelClass}>
          <div className={`${cardClass} overflow-hidden`}>
            <div
              className={`flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between ${
                isDark ? 'border-slate-800/85' : 'border-slate-200/85'
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'ALL', label: `All (${docs.length})` },
                    { key: 'CLEAN', label: `Clean (${cleanCount})` },
                    { key: 'PENDING', label: `Pending (${pendingCount})` },
                    { key: 'INFECTED', label: `Infected (${infectedCount})` },
                  ] as const
                ).map((tab) => {
                  const active = verdictFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setVerdictFilter(tab.key)}
                      className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? isDark
                            ? 'border-[#3b82f6] bg-blue-500/20 text-white shadow-[0_0_0_1px_rgba(59,130,246,0.3)]'
                            : 'border-[#2563eb] bg-blue-50 text-[#1d4ed8] shadow-[0_0_0_1px_rgba(37,99,235,0.2)]'
                          : isDark
                          ? 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0f172a]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72">
                <MagnifyingGlass
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search document, ref, or owner..."
                  aria-label="Filter scan records"
                  className={`h-9 w-full rounded-lg border pl-9 pr-3 text-xs focus:border-[#3b82f6] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/25 ${
                    isDark
                      ? 'border-slate-700/90 bg-[#090d16] text-slate-100 placeholder:text-slate-500'
                      : 'border-slate-200 bg-white text-[#0f172a] placeholder:text-slate-400'
                  }`}
                />
              </div>
            </div>

            {loading ? (
              <div className={`p-8 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Loading ClamAV telemetry...
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className={`p-10 text-center text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {docs.length === 0
                  ? 'No document scan events recorded yet.'
                  : 'No scan events match your current filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead>
                    <tr
                      className={`border-b text-xs font-semibold uppercase tracking-wider ${
                        isDark
                          ? 'border-slate-800/90 bg-[#090d16]/70 text-slate-400'
                          : 'border-slate-200/90 bg-slate-50/90 text-slate-500'
                      }`}
                    >
                      <th className="px-5 py-3.5">Document</th>
                      <th className="px-4 py-3.5">Submitter</th>
                      <th className="px-4 py-3.5">Size</th>
                      <th className="px-4 py-3.5">Scan Verdict</th>
                      <th className="px-4 py-3.5">Storage Zone</th>
                      <th className="px-4 py-3.5">Updated</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-slate-800/80' : 'divide-slate-200/80'}`}>
                    {filteredDocs.map((doc) => (
                      <tr
                        key={doc.id}
                        className={`transition-colors ${
                          isDark ? 'hover:bg-slate-900/55' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                isDark
                                  ? 'border-slate-700 bg-slate-900 text-[#93c5fd]'
                                  : 'border-blue-200 bg-blue-50 text-[#1d4ed8]'
                              }`}
                            >
                              {doc.fileExtension}
                            </span>
                            <div className="min-w-0">
                              <p className={`max-w-[220px] truncate font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                                {doc.originalFileName}
                              </p>
                              <p className={`font-mono text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {doc.referenceCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={`px-4 py-3.5 text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          {doc.ownerName}
                        </td>
                        <td className={`px-4 py-3.5 text-xs tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {formatBytes(doc.sizeBytes)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getScanBadgeClass(
                              doc.scanStatus
                            )}`}
                          >
                            {doc.scanStatus}
                          </span>
                        </td>
                        <td className={`px-4 py-3.5 font-mono text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          {doc.storageZone}
                        </td>
                        <td className={`px-4 py-3.5 text-xs tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {formatDateTime(doc.updatedAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {doc.status === 'PENDING_SCAN' && (
                              <button
                                type="button"
                                disabled={rescanningId === doc.id}
                                onClick={() => handleRescan(doc)}
                                className="sdss-btn-3d-amber h-8 px-2.5 text-xs"
                              >
                                <ArrowsClockwise
                                  size={13}
                                  weight="bold"
                                  className={rescanningId === doc.id ? 'animate-spin' : ''}
                                />
                                Rescan
                              </button>
                            )}
                            <Link
                              to={`/documents/${doc.id}`}
                              className={`${secondaryBtn} h-8 px-2.5 text-xs`}
                            >
                              Timeline
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
