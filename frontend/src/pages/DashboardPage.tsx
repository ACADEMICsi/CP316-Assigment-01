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
import { ClamAvPipelineIllustration, QuarantineTimelineChart } from '../components/AdminVisuals';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

const STATUS_STYLE_DARK: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-500/35 bg-emerald-500/15 text-[#4ade80]',
  PENDING_SCAN: 'border-amber-500/35 bg-amber-500/15 text-[#fbbf24]',
  REJECTED: 'border-red-500/35 bg-red-500/15 text-[#f87171]',
  RECEIVED: 'border-blue-500/35 bg-blue-500/15 text-[#60a5fa]',
};

const STATUS_STYLE_LIGHT: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-[#15803d]',
  PENDING_SCAN: 'border-amber-200 bg-amber-50 text-[#b45309]',
  REJECTED: 'border-red-200 bg-red-50 text-[#dc2626]',
  RECEIVED: 'border-blue-200 bg-blue-50 text-[#1d4ed8]',
};

export function DashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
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

  const cardClass = isDark ? 'sdss-admin-card' : 'sdss-glass-card';
  const bezelClass = isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel';
  const secondaryBtn = isDark ? 'sdss-btn-3d-ink' : 'sdss-btn-3d-secondary';
  const statusStyles = isDark ? STATUS_STYLE_DARK : STATUS_STYLE_LIGHT;

  return (
    <AppShell
      eyebrow="Active Document Workspace"
      title="Workspace overview"
      description="Your active SDSS session, department placement, and real-time ClamAV quarantine summary."
      actions={
        <Link to="/documents" className="sdss-btn-3d h-10 px-4 text-xs">
          <CloudArrowUp size={16} weight="bold" aria-hidden="true" />
          Upload document
        </Link>
      }
    >
      <div className="sdss-launch space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total submissions" value={totalCount} loading={loading} icon={FileText} tone="blue" isDark={isDark} />
          <StatCard label="Pending scan" value={pendingCount} loading={loading} icon={Clock} tone="amber" isDark={isDark} />
          <StatCard label="Verified accepted" value={acceptedCount} loading={loading} icon={CheckCircle} tone="green" isDark={isDark} />
          <StatCard label="Rejected threats" value={rejectedCount} loading={loading} icon={ShieldWarning} tone="red" isDark={isDark} />
        </div>

        {/* Workspace Telemetry Graphs matching Admin Panel */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <QuarantineTimelineChart docs={documents} />
          </div>
          <div className="lg:col-span-5">
            <ClamAvPipelineIllustration
              cleanCount={acceptedCount}
              pendingCount={pendingCount}
              infectedCount={rejectedCount}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent submissions */}
          <section className="lg:col-span-8">
            <div className={bezelClass}>
              <div className={`${cardClass} overflow-hidden`}>
                <div
                  className={`flex items-center justify-between border-b px-5 py-4 ${
                    isDark ? 'border-slate-800/85' : 'border-slate-200/85'
                  }`}
                >
                  <div>
                    <h2 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      Recent submissions
                    </h2>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Latest files verified through ClamAV quarantine
                    </p>
                  </div>
                  <Link
                    to="/documents"
                    className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${
                      isDark ? 'text-[#60a5fa]' : 'text-[#2563eb]'
                    }`}
                  >
                    Open documents
                    <ArrowRight size={13} weight="bold" />
                  </Link>
                </div>

                {loading ? (
                  <div className={`p-6 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Loading submissions...
                  </div>
                ) : error ? (
                  <div className={`p-6 text-sm ${isDark ? 'text-red-300' : 'text-[#dc2626]'}`}>
                    {error}
                  </div>
                ) : documents.length === 0 ? (
                  <div className="p-9 text-center">
                    <p className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      No documents uploaded yet
                    </p>
                    <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Upload a PDF, DOCX, TXT, PNG, or JPG file to run a ClamAV quarantine check.
                    </p>
                    <Link to="/documents" className="sdss-btn-3d mt-4 h-9 px-4 text-xs">
                      <CloudArrowUp size={15} weight="bold" />
                      Submit first document
                    </Link>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr
                          className={`border-b text-xs font-semibold uppercase tracking-wider ${
                            isDark
                              ? 'border-slate-800/90 bg-[#090d16]/70 text-slate-400'
                              : 'border-slate-200/90 bg-slate-50/90 text-slate-500'
                          }`}
                        >
                          <th className="px-5 py-3">Document</th>
                          <th className="px-4 py-3">Reference</th>
                          <th className="px-4 py-3">Size</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDark ? 'divide-slate-800/80' : 'divide-slate-200/80'}`}>
                        {documents.slice(0, 5).map((doc) => (
                          <tr
                            key={doc.id}
                            className={`transition-colors ${
                              isDark ? 'hover:bg-slate-900/55' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="px-5 py-3.5">
                              <p
                                className={`max-w-[220px] truncate font-semibold ${
                                  isDark ? 'text-white' : 'text-[#0f172a]'
                                }`}
                              >
                                {doc.originalFileName}
                              </p>
                              <p
                                className={`text-[11px] tabular-nums ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {formatDateTime(doc.createdAt)}
                              </p>
                            </td>
                            <td
                              className={`px-4 py-3.5 font-mono text-xs ${
                                isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {doc.referenceCode}
                            </td>
                            <td
                              className={`px-4 py-3.5 text-xs tabular-nums ${
                                isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {formatBytes(doc.sizeBytes)}
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyles[doc.status]}`}
                              >
                                {doc.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <Link to={`/documents/${doc.id}`} className={`${secondaryBtn} h-8 px-3 text-xs`}>
                                Inspect
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Profile & Access Card */}
          <section className="space-y-4 lg:col-span-4">
            <div className={bezelClass}>
              <div className={`${cardClass} p-5`}>
                <h2 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  Account placement
                </h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <div
                    className={`flex justify-between gap-2 border-b pb-2.5 ${
                      isDark ? 'border-slate-800/80' : 'border-slate-200/80'
                    }`}
                  >
                    <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Name</dt>
                    <dd className={`font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      {user?.name}
                    </dd>
                  </div>
                  <div
                    className={`flex justify-between gap-2 border-b pb-2.5 ${
                      isDark ? 'border-slate-800/80' : 'border-slate-200/80'
                    }`}
                  >
                    <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Work email</dt>
                    <dd
                      className={`max-w-[180px] truncate font-medium ${
                        isDark ? 'text-slate-200' : 'text-[#0f172a]'
                      }`}
                    >
                      {user?.email}
                    </dd>
                  </div>
                  <div
                    className={`flex justify-between gap-2 border-b pb-2.5 ${
                      isDark ? 'border-slate-800/80' : 'border-slate-200/80'
                    }`}
                  >
                    <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Department</dt>
                    <dd className={`font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      {user?.department || 'Not assigned'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                      Position & status
                    </dt>
                    <dd className={`font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      {user ? `${formatPosition(user.position)} (${user.status})` : '-'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {canManagePeople(user) && (
              <div className={bezelClass}>
                <div className={`${cardClass} p-5`}>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#3b82f6]">
                    <Users size={15} weight="bold" />
                    <span>Administration</span>
                  </div>
                  <p className={`mt-2 text-xs leading-5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    Onboard company personnel, update department transfers, or review quarantined files
                    in the security console.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to="/admin/users" className="sdss-btn-3d h-9 px-3.5 text-xs">
                      Manage people
                    </Link>
                    {user?.role === 'ADMIN' && (
                      <Link to="/admin/security" className={`${secondaryBtn} h-9 px-3.5 text-xs`}>
                        Quarantine monitor
                      </Link>
                    )}
                  </div>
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
  isDark,
}: {
  label: string;
  value: number;
  loading: boolean;
  icon: typeof FileText;
  tone: 'blue' | 'amber' | 'green' | 'red';
  isDark: boolean;
}) {
  const iconStyle =
    tone === 'blue'
      ? isDark
        ? 'border-blue-500/30 bg-blue-500/15 text-[#60a5fa]'
        : 'border-blue-200 bg-blue-50 text-[#2563eb]'
      : tone === 'amber'
      ? isDark
        ? 'border-amber-500/30 bg-amber-500/15 text-[#fbbf24]'
        : 'border-amber-200 bg-amber-50 text-[#d97706]'
      : tone === 'green'
      ? isDark
        ? 'border-emerald-500/30 bg-emerald-500/15 text-[#4ade80]'
        : 'border-emerald-200 bg-emerald-50 text-[#16a34a]'
      : isDark
      ? 'border-red-500/30 bg-red-500/15 text-[#f87171]'
      : 'border-red-200 bg-red-50 text-[#dc2626]';

  return (
    <div className={`${isDark ? 'sdss-admin-card' : 'sdss-glass-card'} p-5`}>
      <div className="flex items-center justify-between">
        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          {label}
        </span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg border ${iconStyle}`}>
          <Icon size={16} weight="bold" aria-hidden="true" />
        </span>
      </div>
      <p
        className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${
          isDark ? 'text-white' : 'text-[#0f172a]'
        }`}
      >
        {loading ? '-' : value}
      </p>
    </div>
  );
}
