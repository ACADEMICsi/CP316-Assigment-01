import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowsClockwise, CheckCircle, ShieldWarning, Warning } from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import { formatDateTime, listDocuments, rescanDocument, type DocumentRecord } from '../api/documents';
import { AppShell } from '../components/AppShell';

export function AdminSecurityPage() {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [rescanningId, setRescanningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listDocuments()
      .then((rows) => {
        setDocs(rows);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load ClamAV scan records');
      })
      .finally(() => setLoading(false));
  }, []);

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

  return (
    <AppShell
      theme="dark"
      title="Quarantine and ClamAV monitor"
      description="Inspect TCP INSTREAM scan verdicts, purged malware submissions, and retry PENDING_SCAN holds."
    >
      <div className="sdss-launch space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#243247] bg-[#1e293b] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Clean verified files</span>
              <CheckCircle size={16} className="text-[#22c55e]" />
            </div>
            <p className="mt-3 text-2xl font-semibold text-white tabular-nums">{cleanCount}</p>
          </div>

          <div className="rounded-xl border border-[#243247] bg-[#1e293b] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Quarantined (PENDING_SCAN)</span>
              <Warning size={16} className="text-[#f59e0b]" />
            </div>
            <p className="mt-3 text-2xl font-semibold text-[#f59e0b] tabular-nums">{pendingCount}</p>
          </div>

          <div className="rounded-xl border border-[#243247] bg-[#1e293b] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Rejected malware threats</span>
              <ShieldWarning size={16} className="text-[#ef4444]" />
            </div>
            <p className="mt-3 text-2xl font-semibold text-[#ef4444] tabular-nums">{infectedCount}</p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#243247] bg-[#1e293b]">
          {loading ? (
            <div className="p-8 text-sm text-slate-400">Loading ClamAV telemetry...</div>
          ) : docs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No document scan events recorded yet.
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#243247] bg-[#111c2e] text-xs font-semibold text-slate-400">
                  <th className="px-5 py-3">Document</th>
                  <th className="px-4 py-3">Submitter</th>
                  <th className="px-4 py-3">Scan Status</th>
                  <th className="px-4 py-3">Storage Zone</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243247]">
                {docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#111c2e]/50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">{doc.originalFileName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{doc.referenceCode}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-300">{doc.ownerName}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          doc.scanStatus === 'CLEAN'
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-[#22c55e]'
                            : doc.scanStatus === 'INFECTED'
                            ? 'border-red-500/30 bg-red-500/15 text-[#ef4444]'
                            : 'border-amber-500/30 bg-amber-500/15 text-[#f59e0b]'
                        }`}
                      >
                        {doc.scanStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-300">{doc.storageZone}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-400 tabular-nums">
                      {formatDateTime(doc.updatedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {doc.status === 'PENDING_SCAN' && (
                          <button
                            type="button"
                            disabled={rescanningId === doc.id}
                            onClick={() => handleRescan(doc)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 text-xs font-semibold text-[#f59e0b] hover:bg-amber-500/25"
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
                          className="sdss-btn-3d-ink h-8 px-2.5 text-xs"
                        >
                          Timeline
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
