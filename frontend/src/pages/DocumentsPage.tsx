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

const STATUS_BADGE: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-[#16a34a]',
  PENDING_SCAN: 'border-amber-200 bg-amber-50 text-[#d97706]',
  REJECTED: 'border-red-200 bg-red-50 text-[#dc2626]',
  RECEIVED: 'border-blue-200 bg-blue-50 text-[#0d44e8]',
};

type SortKey = 'createdAt' | 'originalFileName' | 'sizeBytes' | 'status';

export function DocumentsPage() {
  const { user } = useAuth();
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

  return (
    <AppShell
      title="Documents"
      description="Upload documents into quarantine for ClamAV scanning, monitor verification status, and download accepted files."
    >
      <div className="space-y-6">
        <UploadForm
          onUploaded={(created) => {
            setDocuments((prev) => [created, ...prev]);
          }}
        />

        {actionError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#dc2626]"
          >
            {actionError}
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <MagnifyingGlass
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by file name or reference..."
              className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#0d44e8] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | '')}
            aria-label="Filter by status"
            className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] focus:border-[#0d44e8] focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="ACCEPTED">ACCEPTED</option>
            <option value="PENDING_SCAN">PENDING_SCAN</option>
            <option value="REJECTED">REJECTED</option>
            <option value="RECEIVED">RECEIVED</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
          {loading ? (
            <div className="p-8 text-sm text-[#64748b]">Loading documents...</div>
          ) : error ? (
            <div className="p-6 text-sm text-[#dc2626]">{error}</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <FileText size={28} className="text-[#94a3b8]" />
              <p className="mt-3 text-sm font-semibold text-[#0f172a]">No matching documents</p>
              <p className="mt-1 text-xs text-[#64748b]">
                Upload a document above or clear your active filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-xs font-semibold text-[#64748b]">
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('originalFileName')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a]"
                      >
                        Document <ArrowsDownUp size={12} />
                      </button>
                    </th>
                    <th className="px-4 py-3">Reference</th>
                    {isAdmin && <th className="px-4 py-3">Owner</th>}
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('sizeBytes')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a]"
                      >
                        Size <ArrowsDownUp size={12} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('createdAt')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a]"
                      >
                        Submitted <ArrowsDownUp size={12} />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a]"
                      >
                        Status <ArrowsDownUp size={12} />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {filtered.map((doc) => (
                    <tr key={doc.id} className="hover:bg-[#f8fafc]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="rounded border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0f172a]">
                            {doc.fileExtension}
                          </span>
                          <span className="max-w-[240px] truncate font-medium text-[#0f172a]">
                            {doc.originalFileName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#64748b]">
                        {doc.referenceCode}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3.5 text-xs text-[#334155]">{doc.ownerName}</td>
                      )}
                      <td className="px-4 py-3.5 text-xs text-[#64748b] tabular-nums">
                        {formatBytes(doc.sizeBytes)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748b] tabular-nums">
                        {formatDateTime(doc.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[doc.status]}`}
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
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-[#d97706] hover:bg-amber-100 disabled:opacity-50"
                            >
                              <ArrowsClockwise
                                size={13}
                                className={rescanningId === doc.id ? 'animate-spin' : ''}
                              />
                              Rescan
                            </button>
                          )}
                          <Link
                            to={`/documents/${doc.id}`}
                            className="sdss-btn-3d-secondary h-8 px-2.5 text-xs"
                          >
                            <Eye size={13} />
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
                            className={doc.downloadable ? 'sdss-btn-3d h-8 px-2.5 text-xs' : 'inline-flex h-8 items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-slate-400 cursor-not-allowed opacity-50'}
                          >
                            <DownloadSimple size={13} />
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
    </AppShell>
  );
}
