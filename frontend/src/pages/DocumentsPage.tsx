import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowsClockwise,
  ArrowsDownUp,
  DownloadSimple,
  Eye,
  FileText,
  MagnifyingGlass,
} from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import {
  downloadDocumentFile,
  formatBytes,
  formatDateTime,
  listDocuments,
  rescanDocument,
  type DocumentRecord,
  type DocumentStatus,
} from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { UploadForm } from '../components/UploadForm';
import { useTheme } from '../theme/ThemeContext';

const STATUS_BADGE_DARK: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-500/35 bg-emerald-500/15 text-[#4ade80]',
  PENDING_SCAN: 'border-amber-500/35 bg-amber-500/15 text-[#fbbf24]',
  REJECTED: 'border-red-500/35 bg-red-500/15 text-[#f87171]',
  RECEIVED: 'border-blue-500/35 bg-blue-500/15 text-[#60a5fa]',
};

const STATUS_BADGE_LIGHT: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-[#15803d]',
  PENDING_SCAN: 'border-amber-200 bg-amber-50 text-[#b45309]',
  REJECTED: 'border-red-200 bg-red-50 text-[#dc2626]',
  RECEIVED: 'border-blue-200 bg-blue-50 text-[#1d4ed8]',
};

type SortKey = 'createdAt' | 'originalFileName' | 'sizeBytes' | 'status';

export function DocumentsPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const isAdmin = user?.role === 'ADMIN';

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rescanningId, setRescanningId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | ''>('');
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortAsc, setSortAsc] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listDocuments();
      setDocuments(rows);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents
      .filter((d) => {
        if (statusFilter && d.status !== statusFilter) return false;
        if (
          q &&
          !d.originalFileName.toLowerCase().includes(q) &&
          !d.referenceCode.toLowerCase().includes(q) &&
          !(d.extractedText ?? '').toLowerCase().includes(q) &&
          !d.ownerName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'createdAt') {
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        } else if (sortKey === 'sizeBytes') {
          cmp = a.sizeBytes - b.sizeBytes;
        } else {
          cmp = a[sortKey].localeCompare(b[sortKey]);
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [documents, search, statusFilter, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key !== 'createdAt');
    }
  }

  async function handleDownload(doc: DocumentRecord) {
    setActionError(null);
    try {
      await downloadDocumentFile(doc.id, doc.originalFileName);
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Download blocked');
    }
  }

  async function handleRescan(doc: DocumentRecord) {
    setRescanningId(doc.id);
    setActionError(null);
    try {
      const updated = await rescanDocument(doc.id);
      setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Rescan failed');
    } finally {
      setRescanningId(null);
    }
  }

  const cardClass = isDark ? 'sdss-admin-card' : 'sdss-glass-card';
  const bezelClass = isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel';
  const secondaryBtn = isDark ? 'sdss-btn-3d-ink' : 'sdss-btn-3d-secondary';
  const statusStyles = isDark ? STATUS_BADGE_DARK : STATUS_BADGE_LIGHT;

  return (
    <AppShell
      eyebrow="Quarantine Intake & Vault"
      title="Documents"
      description="Upload documents into quarantine for ClamAV scanning, monitor verification status, and download accepted files."
    >
      <div className="sdss-launch space-y-6">
        <UploadForm
          onUploaded={(created) => {
            setDocuments((prev) => [created, ...prev]);
          }}
        />

        {actionError && (
          <div
            role="alert"
            className={`rounded-xl border px-4 py-3 text-sm ${
              isDark
                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                : 'border-red-200 bg-red-50 text-[#dc2626]'
            }`}
          >
            {actionError}
          </div>
        )}

        <div className={bezelClass}>
          <div className={`${cardClass} overflow-hidden`}>
            <div
              className={`flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center ${
                isDark ? 'border-slate-800/85' : 'border-slate-200/85'
              }`}
            >
              <div className="relative flex-1">
                <MagnifyingGlass
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by file name or reference..."
                  className={`h-9 w-full rounded-lg border pl-9 pr-3 text-xs focus:border-[#3b82f6] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/25 ${
                    isDark
                      ? 'border-slate-700/90 bg-[#090d16] text-slate-100 placeholder:text-slate-500'
                      : 'border-slate-200 bg-white text-[#0f172a] placeholder:text-slate-400'
                  }`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | '')}
                aria-label="Filter by status"
                className={`h-9 rounded-lg border px-3 text-xs font-medium focus:border-[#3b82f6] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/25 ${
                  isDark
                    ? 'border-slate-700/90 bg-[#090d16] text-slate-100'
                    : 'border-slate-200 bg-white text-[#0f172a]'
                }`}
              >
                <option value="">All statuses</option>
                <option value="ACCEPTED">ACCEPTED</option>
                <option value="PENDING_SCAN">PENDING_SCAN</option>
                <option value="REJECTED">REJECTED</option>
                <option value="RECEIVED">RECEIVED</option>
              </select>
            </div>

            {loading ? (
              <div className={`p-8 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Loading documents...
              </div>
            ) : error ? (
              <div className={`p-6 text-sm ${isDark ? 'text-red-300' : 'text-[#dc2626]'}`}>
                {error}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <FileText size={28} className={isDark ? 'text-slate-500' : 'text-slate-400'} />
                <p className={`mt-3 text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  No matching documents
                </p>
                <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Upload a document above or clear your active filters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead>
                    <tr
                      className={`border-b text-xs font-semibold uppercase tracking-wider ${
                        isDark
                          ? 'border-slate-800/90 bg-[#090d16]/70 text-slate-400'
                          : 'border-slate-200/90 bg-slate-50/90 text-slate-500'
                      }`}
                    >
                      <th className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('originalFileName')}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? 'hover:text-white' : 'hover:text-[#0f172a]'
                          }`}
                        >
                          Document <ArrowsDownUp size={12} />
                        </button>
                      </th>
                      <th className="px-4 py-3.5">Reference</th>
                      {isAdmin && <th className="px-4 py-3.5">Owner</th>}
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('sizeBytes')}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? 'hover:text-white' : 'hover:text-[#0f172a]'
                          }`}
                        >
                          Size <ArrowsDownUp size={12} />
                        </button>
                      </th>
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('createdAt')}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? 'hover:text-white' : 'hover:text-[#0f172a]'
                          }`}
                        >
                          Submitted <ArrowsDownUp size={12} />
                        </button>
                      </th>
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('status')}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? 'hover:text-white' : 'hover:text-[#0f172a]'
                          }`}
                        >
                          Status <ArrowsDownUp size={12} />
                        </button>
                      </th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-slate-800/80' : 'divide-slate-200/80'}`}>
                    {filtered.map((doc) => (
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
                            <span
                              className={`max-w-[240px] truncate font-semibold ${
                                isDark ? 'text-white' : 'text-[#0f172a]'
                              }`}
                            >
                              {doc.originalFileName}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 font-mono text-xs ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {doc.referenceCode}
                        </td>
                        {isAdmin && (
                          <td
                            className={`px-4 py-3.5 text-xs ${
                              isDark ? 'text-slate-300' : 'text-slate-700'
                            }`}
                          >
                            {doc.ownerName}
                          </td>
                        )}
                        <td
                          className={`px-4 py-3.5 text-xs tabular-nums ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {formatBytes(doc.sizeBytes)}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-xs tabular-nums ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {formatDateTime(doc.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyles[doc.status]}`}
                          >
                            {doc.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            {isAdmin && doc.status === 'PENDING_SCAN' && (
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
                            <Link to={`/documents/${doc.id}`} className={`${secondaryBtn} h-8 px-2.5 text-xs`}>
                              <Eye size={13} weight="bold" />
                              Details
                            </Link>
                            <button
                              type="button"
                              disabled={!doc.downloadable}
                              onClick={() => handleDownload(doc)}
                              title={
                                doc.downloadable
                                  ? 'Download verified file'
                                  : 'Download blocked unless status is ACCEPTED'
                              }
                              className={
                                doc.downloadable
                                  ? 'sdss-btn-3d h-8 px-2.5 text-xs'
                                  : `inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-not-allowed opacity-45 ${
                                      isDark
                                        ? 'border-slate-700 bg-slate-900 text-slate-500'
                                        : 'border-slate-200 bg-slate-100 text-slate-400'
                                    }`
                              }
                            >
                              <DownloadSimple size={13} weight="bold" />
                              Download
                            </button>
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
