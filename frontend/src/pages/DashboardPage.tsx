import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle,
  Clock,
  CloudArrowUp,
  FileText,
  ShieldWarning,
  Users,
} from '@phosphor-icons/react';
import { canManagePeople, formatPosition } from '../api/auth';
import { ApiError } from '../api/client';
import { formatBytes, formatDateTime, listDocuments, type DocumentRecord, type DocumentStatus } from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';

const STATUS_STYLE: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-[#16a34a]',
  PENDING_SCAN: 'border-amber-200 bg-amber-50 text-[#d97706]',
  REJECTED: 'border-red-200 bg-red-50 text-[#dc2626]',
  RECEIVED: 'border-blue-200 bg-blue-50 text-[#0d44e8]',
};

export function DashboardPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listDocuments()
      .then((rows) => {
        if (active) {
          setDocuments(rows);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load recent submissions');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalCount = documents.length;
  const pendingCount = documents.filter((d) => d.status === 'RECEIVED' || d.status === 'PENDING_SCAN').length;
  const acceptedCount = documents.filter((d) => d.status === 'ACCEPTED').length;
  const rejectedCount = documents.filter((d) => d.status === 'REJECTED').length;

  return (
    <AppShell
      title="Workspace overview"
      description="Your active SDSS session, department placement, and quarantine verification summary."
      actions={
        <Link
          to="/documents"
          className="sdss-btn-3d h-10 px-4 text-xs"
        >
          <CloudArrowUp size={16} weight="regular" aria-hidden="true" />
          Upload document
        </Link>
      }
    >
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total submissions" value={totalCount} loading={loading} icon={FileText} tone="blue" />
          <StatCard label="Pending scan" value={pendingCount} loading={loading} icon={Clock} tone="amber" />
          <StatCard label="Verified accepted" value={acceptedCount} loading={loading} icon={CheckCircle} tone="green" />
          <StatCard label="Rejected threats" value={rejectedCount} loading={loading} icon={ShieldWarning} tone="red" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent submissions */}
          <section className="rounded-xl border border-[#e2e8f0] bg-white lg:col-span-8 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0f172a]">Recent submissions</h2>
                <p className="text-xs text-[#64748b]">Latest files verified through ClamAV quarantine</p>
              </div>
              <Link
                to="/documents"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d44e8] hover:underline"
              >
                Open documents
                <ArrowRight size={13} />
              </Link>
            </div>

            {loading ? (
              <div className="p-6 text-sm text-[#64748b]">Loading submissions...</div>
            ) : error ? (
              <div className="p-6 text-sm text-[#dc2626]">{error}</div>
            ) : documents.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-[#0f172a]">No documents uploaded yet</p>
                <p className="mt-1 text-xs text-[#64748b]">
                  Upload a PDF, DOCX, TXT, PNG, or JPG file to run a ClamAV quarantine check.
                </p>
                <Link
                  to="/documents"
                  className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#0d44e8] px-4 text-xs font-semibold text-white hover:bg-[#0a37be]"
                >
                  <CloudArrowUp size={15} />
                  Submit first document
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-xs font-semibold text-[#64748b]">
                      <th className="px-5 py-3">Document</th>
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {documents.slice(0, 5).map((doc) => (
                      <tr key={doc.id} className="hover:bg-[#f8fafc]">
                        <td className="px-5 py-3.5">
                          <p className="max-w-[220px] truncate font-medium text-[#0f172a]">
                            {doc.originalFileName}
                          </p>
                          <p className="text-[11px] text-[#64748b] tabular-nums">
                            {formatDateTime(doc.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-[#64748b]">
                          {doc.referenceCode}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#64748b] tabular-nums">
                          {formatBytes(doc.sizeBytes)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[doc.status]}`}
                          >
                            {doc.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={`/documents/${doc.id}`}
                            className="text-xs font-semibold text-[#0d44e8] hover:underline"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Profile & Access Card */}
          <section className="space-y-4 lg:col-span-4">
            <div className="sdss-launch rounded-xl border border-[#e2e8f0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#0f172a]">Account placement</h2>
              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex justify-between gap-2 border-b border-[#e2e8f0] pb-2.5">
                  <dt className="text-[#64748b]">Name</dt>
                  <dd className="font-medium text-[#0f172a]">{user?.name}</dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#e2e8f0] pb-2.5">
                  <dt className="text-[#64748b]">Work email</dt>
                  <dd className="truncate max-w-[180px] font-medium text-[#0f172a]">{user?.email}</dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#e2e8f0] pb-2.5">
                  <dt className="text-[#64748b]">Department</dt>
                  <dd className="font-medium text-[#0f172a]">{user?.department || 'Not assigned'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748b]">Position and status</dt>
                  <dd className="font-medium text-[#0f172a]">
                    {user ? `${formatPosition(user.position)} (${user.status})` : '-'}
                  </dd>
                </div>
              </dl>
            </div>

            {canManagePeople(user) && (
              <div className="rounded-xl border border-[#243247] bg-[#0b1220] p-5 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#3b82f6]">
                  <Users size={15} />
                  <span>Administration</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-300">
                  Onboard company personnel, update department transfers, or review quarantined files
                  in the security console.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to="/admin/users"
                    className="sdss-btn-3d h-9 px-3.5 text-xs"
                  >
                    Manage people
                  </Link>
                  {user?.role === 'ADMIN' && (
                    <Link
                      to="/admin/security"
                      className="sdss-btn-3d-ink h-9 px-3.5 text-xs"
                    >
                      Quarantine monitor
                    </Link>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function StatCard({
  label,
  value,
  loading,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  loading: boolean;
  icon: typeof FileText;
  tone: 'blue' | 'amber' | 'green' | 'red';
}) {
  const iconStyle =
    tone === 'blue'
      ? 'bg-blue-50 text-[#0d44e8]'
      : tone === 'amber'
      ? 'bg-amber-50 text-[#d97706]'
      : tone === 'green'
      ? 'bg-emerald-50 text-[#16a34a]'
      : 'bg-red-50 text-[#dc2626]';

  return (
    <div className="rounded-xl border border-[#e2e8f0] bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#64748b]">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconStyle}`}>
          <Icon size={16} weight="regular" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold text-[#0f172a] tabular-nums">
        {loading ? '-' : value}
      </p>
    </div>
  );
}
