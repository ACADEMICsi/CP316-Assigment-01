import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle,
  Clock,
  CloudArrowUp,
  FileText,
  MagnifyingGlass,
  ShieldWarning,
  Users,
} from '@phosphor-icons/react';
import { canManagePeople, formatPosition } from '../api/auth';
import { ApiError } from '../api/client';
import {
  formatBytes,
  formatDateTime,
  listDocuments,
  type DocumentRecord,
  type DocumentStatus,
} from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { ClamAvPipelineIllustration, QuarantineTimelineChart } from '../components/AdminVisuals';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

const STATUS_STYLE_LIGHT: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  PENDING_SCAN: 'border-amber-200 bg-amber-50 text-amber-800',
  REJECTED: 'border-red-200 bg-red-50 text-red-700',
  RECEIVED: 'border-[#e5e7eb] bg-[#faf9f7] text-[#484848]',
};

const STATUS_STYLE_DARK: Record<DocumentStatus, string> = {
  ACCEPTED: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  PENDING_SCAN: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  REJECTED: 'border-red-500/35 bg-red-500/15 text-red-300',
  RECEIVED: 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]',
};

const STATUS_LABEL: Record<DocumentStatus, string> = {
  ACCEPTED: 'Accepted',
  PENDING_SCAN: 'Pending scan',
  REJECTED: 'Rejected',
  RECEIVED: 'Received',
};

export function DashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'ADMIN';

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickQuery, setQuickQuery] = useState('');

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

  function handleQuickSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/documents?q=${encodeURIComponent(q)}` : '/documents');
  }

  const totalCount = documents.length;
  const pendingCount = documents.filter((d) => d.status === 'RECEIVED' || d.status === 'PENDING_SCAN').length;
  const acceptedCount = documents.filter((d) => d.status === 'ACCEPTED').length;
  const rejectedCount = documents.filter((d) => d.status === 'REJECTED').length;

  const surface = isDark
    ? 'border-[#262626] bg-[#141414] text-[#fafafa]'
    : 'border-[#ebebeb] bg-white text-[#222222]';
  const divider = isDark ? 'border-[#262626]' : 'border-[#ebebeb]';
  const divideY = isDark ? 'divide-[#262626]' : 'divide-[#ebebeb]';
  const primaryText = isDark ? 'text-white' : 'text-[#222222]';
  const mutedText = isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]';
  const statusStyles = isDark ? STATUS_STYLE_DARK : STATUS_STYLE_LIGHT;

  return (
    <AppShell
      title="Overview"
      description={
        isAdmin
          ? 'Monitor document intake, security checks, and system activity across collections.'
          : 'Search company documents, submit new files, and check recent activity.'
      }
      actions={
        <Link to="/documents?upload=1" className="sdss-btn-3d h-10 px-4 text-xs no-underline">
          <CloudArrowUp size={16} aria-hidden="true" />
          Submit document
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Quick Search Bar */}
        <form
          onSubmit={handleQuickSearch}
          className={`flex flex-col gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-center ${surface}`}
        >
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlass
              size={16}
              className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
              aria-hidden="true"
            />
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              aria-label="Quick search documents"
              placeholder="Find a document by title, extracted text, file name, or PO number..."
              className={`h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none transition-colors ${
                isDark
                  ? 'border-[#333333] bg-[#0e0e0e] text-white placeholder:text-[#71717a] focus:border-[#a1a1aa]'
                  : 'border-[#d4d4d4] bg-white text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827]'
              }`}
            />
          </div>
          <button type="submit" className="sdss-btn-3d h-10 px-5 text-xs">
            Search library
          </button>
        </form>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard label="Accessible documents" value={totalCount} loading={loading} icon={FileText} isDark={isDark} />
          <StatCard label="Verified accepted" value={acceptedCount} loading={loading} icon={CheckCircle} isDark={isDark} />
          <StatCard label="Pending scan" value={pendingCount} loading={loading} icon={Clock} isDark={isDark} />
          <StatCard label="Rejected" value={rejectedCount} loading={loading} icon={ShieldWarning} isDark={isDark} />
        </div>

        {/* ClamAV Telemetry Graphs: System Administrators Only */}
        {isAdmin && (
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
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent submissions */}
          <section className={`overflow-hidden rounded-xl border lg:col-span-8 ${surface}`}>
            <div className={`flex items-center justify-between border-b px-5 py-4 ${divider}`}>
              <div>
                <h2 className={`text-sm font-semibold ${primaryText}`}>Recent documents</h2>
                <p className={`mt-0.5 text-xs ${mutedText}`}>
                  Latest files available to your account
                </p>
              </div>
              <Link
                to="/documents"
                className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${primaryText}`}
              >
                View all
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className={`p-6 text-sm ${mutedText}`}>Loading recent documents...</div>
            ) : error ? (
              <div className={`p-6 text-sm ${isDark ? 'text-red-400' : 'text-red-700'}`}>{error}</div>
            ) : documents.length === 0 ? (
              <div className="p-9 text-center">
                <p className={`text-sm font-semibold ${primaryText}`}>No documents yet</p>
                <p className={`mt-1 text-xs ${mutedText}`}>
                  Submit a PDF, DOCX, TXT, PNG, or JPG file to scan and index it into your library.
                </p>
                <Link
                  to="/documents?upload=1"
                  className="sdss-btn-3d mt-4 inline-flex h-9 px-4 text-xs no-underline"
                >
                  <CloudArrowUp size={15} aria-hidden="true" />
                  Submit first document
                </Link>
              </div>
            ) : (
              <div className={`divide-y ${divideY}`}>
                {documents.slice(0, 6).map((doc) => (
                  <div
                    key={doc.id}
                    className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors ${
                      isDark ? 'hover:bg-[#1c1c1c]' : 'hover:bg-[#faf9f7]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/documents/${doc.id}`}
                        className={`block truncate text-sm font-semibold hover:underline ${primaryText}`}
                      >
                        {doc.title || doc.originalFileName}
                      </Link>
                      <p className={`mt-0.5 truncate text-xs ${mutedText}`}>
                        {doc.collectionName} - {formatBytes(doc.sizeBytes)} -{' '}
                        <span className="tabular-nums">{formatDateTime(doc.createdAt)}</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyles[doc.status]}`}
                      >
                        {STATUS_LABEL[doc.status]}
                      </span>
                      <Link
                        to={`/documents/${doc.id}`}
                        className="sdss-btn-3d-secondary h-8 px-3 text-xs no-underline"
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Profile & Admin Shortcuts */}
          <section className="space-y-4 lg:col-span-4">
            <div className={`rounded-xl border p-5 ${surface}`}>
              <h2 className={`text-sm font-semibold ${primaryText}`}>Your account</h2>
              <dl className={`mt-4 divide-y text-xs ${divideY}`}>
                <div className="flex justify-between gap-2 py-2.5 first:pt-0">
                  <dt className={mutedText}>Name</dt>
                  <dd className={`font-semibold ${primaryText}`}>{user?.name}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className={mutedText}>Work email</dt>
                  <dd className={`max-w-[180px] truncate font-medium ${primaryText}`}>
                    {user?.email}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className={mutedText}>Department</dt>
                  <dd className={`font-semibold ${primaryText}`}>
                    {user?.department || 'Not assigned'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5 last:pb-0">
                  <dt className={mutedText}>Role</dt>
                  <dd className={`font-semibold ${primaryText}`}>
                    {user ? formatPosition(user.position) : '-'}
                  </dd>
                </div>
              </dl>
            </div>

            {canManagePeople(user) && (
              <div className={`rounded-xl border p-5 ${surface}`}>
                <div className={`flex items-center gap-2 text-xs font-semibold ${primaryText}`}>
                  <Users size={15} aria-hidden="true" />
                  <span>Management shortcuts</span>
                </div>
                <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>
                  Onboard staff accounts, update department assignments, or review system health.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/admin/users" className="sdss-btn-3d h-9 px-3.5 text-xs no-underline">
                    People directory
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin/health"
                      className="sdss-btn-3d-secondary h-9 px-3.5 text-xs no-underline"
                    >
                      Health & retries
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
  isDark,
}: {
  label: string;
  value: number;
  loading: boolean;
  icon: typeof FileText;
  isDark: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-5 ${
        isDark ? 'border-[#262626] bg-[#141414]' : 'border-[#ebebeb] bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-medium ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
          {label}
        </span>
        <Icon size={16} className={isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'} aria-hidden="true" />
      </div>
      <p
        className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums ${
          isDark ? 'text-white' : 'text-[#222222]'
        }`}
      >
        {loading ? '-' : value}
      </p>
    </div>
  );
}
