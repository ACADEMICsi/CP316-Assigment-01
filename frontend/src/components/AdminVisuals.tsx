import { useMemo, useState } from 'react';
import { Buildings, CheckCircle, Pulse, ShieldCheck, ShieldWarning, Warning } from '@phosphor-icons/react';
import type { DepartmentSummary } from '../api/admin';
import type { UserStatus, UserSummary } from '../api/auth';
import { formatDateTime, type DocumentRecord } from '../api/documents';
import { useTheme } from '../theme/ThemeContext';

/**
 * Dual-theme animated artistic gradient mesh + architectural vector grid backdrop.
 */
export function ShellBackdropArtwork() {
  const { isDark } = useTheme();

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className={`sdss-aurora-drift absolute -left-36 -top-32 h-[540px] w-[620px] rounded-full blur-3xl ${
          isDark ? 'opacity-30' : 'opacity-38'
        }`}
        style={{
          background: isDark
            ? 'radial-gradient(circle at 35% 35%, rgba(37, 99, 235, 0.45), rgba(99, 102, 241, 0.18) 55%, transparent 76%)'
            : 'radial-gradient(circle at 35% 35%, rgba(59, 130, 246, 0.28), rgba(99, 102, 241, 0.14) 55%, transparent 76%)',
        }}
      />
      <div
        className={`sdss-aurora-drift absolute right-[-140px] top-16 h-[560px] w-[640px] rounded-full blur-3xl ${
          isDark ? 'opacity-25' : 'opacity-32'
        }`}
        style={{
          animationDelay: '-6s',
          background: isDark
            ? 'radial-gradient(circle at 60% 40%, rgba(236, 72, 153, 0.34), rgba(59, 130, 246, 0.24) 55%, transparent 78%)'
            : 'radial-gradient(circle at 60% 40%, rgba(236, 72, 153, 0.22), rgba(59, 130, 246, 0.18) 55%, transparent 78%)',
        }}
      />
      <div
        className={`sdss-glow-pulse absolute bottom-[-160px] left-1/3 h-[420px] w-[560px] rounded-full blur-3xl ${
          isDark ? 'opacity-20' : 'opacity-25'
        }`}
        style={{
          background: isDark
            ? 'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.22), rgba(37, 99, 235, 0.16) 55%, transparent 78%)'
            : 'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.16), rgba(99, 102, 241, 0.12) 55%, transparent 78%)',
        }}
      />

      <svg
        className={`absolute inset-0 h-full w-full ${isDark ? 'opacity-[0.22]' : 'opacity-[0.34]'}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="sdss-shell-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke={isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.22)'}
              strokeWidth="1"
            />
          </pattern>
          <radialGradient id="sdss-shell-grid-mask-grad" cx="55%" cy="22%" r="68%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="sdss-shell-grid-mask">
            <rect width="100%" height="100%" fill="url(#sdss-shell-grid-mask-grad)" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#sdss-shell-grid)" mask="url(#sdss-shell-grid-mask)" />
        <g transform="translate(1160 110)" opacity={isDark ? '0.35' : '0.45'}>
          <circle
            cx="0"
            cy="0"
            r="140"
            fill="none"
            stroke={isDark ? 'rgba(96, 165, 250, 0.22)' : 'rgba(37, 99, 235, 0.16)'}
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <circle
            cx="0"
            cy="0"
            r="220"
            fill="none"
            stroke={isDark ? 'rgba(129, 140, 248, 0.14)' : 'rgba(99, 102, 241, 0.12)'}
            strokeWidth="1"
          />
          <circle
            cx="0"
            cy="0"
            r="300"
            fill="none"
            stroke={isDark ? 'rgba(244, 114, 182, 0.1)' : 'rgba(236, 72, 153, 0.1)'}
            strokeWidth="1"
            strokeDasharray="8 10"
          />
        </g>
      </svg>
    </div>
  );
}

export const AdminBackdropArtwork = ShellBackdropArtwork;

/**
 * Interactive horizontal bar chart of live personnel distribution across departments.
 */
export function DepartmentHeadcountChart({
  users,
  departments,
  selectedDept,
  onSelectDept,
}: {
  users: UserSummary[];
  departments: DepartmentSummary[];
  selectedDept: string;
  onSelectDept: (code: string) => void;
}) {
  const { isDark } = useTheme();

  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of users) {
      const code = u.departmentCode || 'UNASSIGNED';
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }

    const mapped = departments.map((dept) => ({
      code: dept.code,
      name: dept.name,
      count: counts.get(dept.code) ?? 0,
    }));

    const unassigned = counts.get('UNASSIGNED') ?? 0;
    if (unassigned > 0) {
      mapped.push({ code: 'UNASSIGNED', name: 'Unassigned', count: unassigned });
    }

    const maxCount = Math.max(1, ...mapped.map((r) => r.count));
    return mapped
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .map((r) => ({
        ...r,
        pct: users.length > 0 ? Math.round((r.count / users.length) * 100) : 0,
        barWidth: Math.max(r.count > 0 ? 10 : 0, Math.round((r.count / maxCount) * 100)),
      }));
  }, [users, departments]);

  return (
    <div className={isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel'}>
      <div className={`${isDark ? 'sdss-admin-card' : 'sdss-glass-card'} p-5 sm:p-6`}>
        <div
          className={`flex flex-wrap items-start justify-between gap-3 border-b pb-4 ${
            isDark ? 'border-slate-800/80' : 'border-slate-200/80'
          }`}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3b82f6]">
              <Buildings size={15} weight="bold" aria-hidden="true" />
              <span>Department coverage</span>
            </div>
            <h2
              className={`mt-1 text-base font-bold tracking-tight ${
                isDark ? 'text-white' : 'text-[#0f172a]'
              }`}
            >
              Personnel distribution by unit
            </h2>
          </div>
          {selectedDept && (
            <button
              type="button"
              onClick={() => onSelectDept('')}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'border-blue-500/35 bg-blue-500/15 text-[#93c5fd] hover:bg-blue-500/25'
                  : 'border-blue-200 bg-blue-50 text-[#1d4ed8] hover:bg-blue-100'
              }`}
            >
              Clear filter
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <p className={`py-8 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            No departments configured yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {rows.map((row) => {
              const active = selectedDept === row.code;
              return (
                <button
                  key={row.code}
                  type="button"
                  onClick={() => onSelectDept(active ? '' : row.code)}
                  className={`group block w-full rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                    active
                      ? isDark
                        ? 'border-[#3b82f6] bg-blue-500/12 shadow-[0_0_0_1px_rgba(59,130,246,0.3)]'
                        : 'border-[#2563eb] bg-blue-50/90 shadow-[0_0_0_1px_rgba(37,99,235,0.2)]'
                      : isDark
                      ? 'border-transparent hover:border-slate-700/80 hover:bg-slate-900/60'
                      : 'border-transparent hover:border-slate-200 hover:bg-slate-100/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span
                      className={`truncate font-semibold ${
                        isDark
                          ? 'text-slate-200 group-hover:text-white'
                          : 'text-slate-700 group-hover:text-[#0f172a]'
                      }`}
                    >
                      {row.name}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[11px] tabular-nums ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      <strong className={`font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                        {row.count}
                      </strong>{' '}
                      ({row.pct}%)
                    </span>
                  </div>
                  <div
                    className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ring-1 ring-inset ${
                      isDark
                        ? 'bg-slate-900/90 ring-slate-800'
                        : 'bg-slate-200/75 ring-slate-200'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: `${row.barWidth}%`,
                        background: active
                          ? 'linear-gradient(90deg, #3b82f6 0%, #ec4899 100%)'
                          : 'linear-gradient(90deg, #2563eb 0%, #6366f1 65%, #ec4899 100%)',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Animated SVG ring chart + interactive lifecycle filter for account statuses.
 */
export function AccountLifecycleDonut({
  users,
  selectedStatus,
  onSelectStatus,
}: {
  users: UserSummary[];
  selectedStatus: UserStatus | '';
  onSelectStatus: (status: UserStatus | '') => void;
}) {
  const { isDark } = useTheme();

  const counts = useMemo(() => {
    const active = users.filter((u) => u.status === 'ACTIVE').length;
    const invited = users.filter((u) => u.status === 'INVITED').length;
    const disabled = users.filter((u) => u.status === 'DISABLED').length;
    return { active, invited, disabled, realTotal: users.length };
  }, [users]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const segments: Array<{
    status: UserStatus;
    label: string;
    count: number;
    color: string;
    gradId: string;
    strokeLen: number;
    offset: number;
  }> = useMemo(() => {
    const raw: Array<{ status: UserStatus; label: string; count: number; color: string; gradId: string }> = [
      { status: 'ACTIVE', label: 'Active', count: counts.active, color: '#22c55e', gradId: 'ring-active' },
      { status: 'INVITED', label: 'Invited', count: counts.invited, color: '#3b82f6', gradId: 'ring-invited' },
      { status: 'DISABLED', label: 'Disabled', count: counts.disabled, color: '#64748b', gradId: 'ring-disabled' },
    ];
    let cumulative = 0;
    return raw.map((item) => {
      const fraction = counts.realTotal > 0 ? item.count / counts.realTotal : 0;
      const strokeLen = fraction * circumference;
      const offset = -cumulative;
      cumulative += strokeLen;
      return { ...item, strokeLen, offset };
    });
  }, [counts, circumference]);

  const headsCount = users.filter((u) => u.position === 'HEAD').length;
  const officersCount = users.filter((u) => u.position === 'OFFICER').length;
  const sysAdminCount = users.filter((u) => u.position === 'SYSTEM_ADMIN').length;

  return (
    <div className={isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel'}>
      <div
        className={`${
          isDark ? 'sdss-admin-card' : 'sdss-glass-card'
        } flex h-full flex-col justify-between p-5 sm:p-6`}
      >
        <div
          className={`flex items-start justify-between gap-3 border-b pb-4 ${
            isDark ? 'border-slate-800/80' : 'border-slate-200/80'
          }`}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#ec4899]">
              <Pulse size={15} weight="bold" aria-hidden="true" />
              <span>Account posture</span>
            </div>
            <h2
              className={`mt-1 text-base font-bold tracking-tight ${
                isDark ? 'text-white' : 'text-[#0f172a]'
              }`}
            >
              Lifecycle & role breakdown
            </h2>
          </div>
          {selectedStatus && (
            <button
              type="button"
              onClick={() => onSelectStatus('')}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'border-blue-500/35 bg-blue-500/15 text-[#93c5fd] hover:bg-blue-500/25'
                  : 'border-blue-200 bg-blue-50 text-[#1d4ed8] hover:bg-blue-100'
              }`}
            >
              Show all
            </button>
          )}
        </div>

        <div className="my-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg viewBox="0 0 132 132" className="h-36 w-36 -rotate-90">
              <defs>
                <linearGradient id="ring-active" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#16a34a" />
                </linearGradient>
                <linearGradient id="ring-invited" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#60a5fa" />
                  <stop offset="100%" stopColor="#4f46e5" />
                </linearGradient>
                <linearGradient id="ring-disabled" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#94a3b8" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
              </defs>
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke={isDark ? 'rgba(30, 41, 59, 0.9)' : 'rgba(226, 232, 240, 0.95)'}
                strokeWidth="12"
              />
              {segments.map((seg) =>
                seg.count > 0 ? (
                  <circle
                    key={seg.status}
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke={`url(#${seg.gradId})`}
                    strokeWidth={selectedStatus === seg.status ? '14' : '12'}
                    strokeLinecap="butt"
                    strokeDasharray={`${seg.strokeLen} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    className="transition-all duration-700 ease-out"
                  />
                ) : null
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`text-2xl font-extrabold tracking-tight tabular-nums ${
                  isDark ? 'text-white' : 'text-[#0f172a]'
                }`}
              >
                {counts.realTotal}
              </span>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                Accounts
              </span>
            </div>
          </div>

          <div className="w-full space-y-2">
            {segments.map((seg) => {
              const active = selectedStatus === seg.status;
              const pct = counts.realTotal > 0 ? Math.round((seg.count / counts.realTotal) * 100) : 0;
              return (
                <button
                  key={seg.status}
                  type="button"
                  onClick={() => onSelectStatus(active ? '' : seg.status)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all cursor-pointer ${
                    active
                      ? isDark
                        ? 'border-[#3b82f6] bg-blue-500/12 text-white'
                        : 'border-[#2563eb] bg-blue-50 text-[#0f172a]'
                      : isDark
                      ? 'border-slate-800/90 bg-slate-900/50 text-slate-300 hover:border-slate-700 hover:text-white'
                      : 'border-slate-200 bg-slate-50/75 text-slate-700 hover:border-slate-300 hover:text-[#0f172a]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className={`font-mono tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <strong className={`font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                      {seg.count}
                    </strong>{' '}
                    ({pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`grid grid-cols-3 gap-2 border-t pt-3.5 text-center text-xs ${
            isDark ? 'border-slate-800/80' : 'border-slate-200/80'
          }`}
        >
          <div className={`rounded-lg px-2 py-2 ${isDark ? 'bg-slate-900/70' : 'bg-slate-100/80'}`}>
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Officers</p>
            <p className={`mt-0.5 font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {officersCount}
            </p>
          </div>
          <div className={`rounded-lg px-2 py-2 ${isDark ? 'bg-slate-900/70' : 'bg-slate-100/80'}`}>
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Dept Heads</p>
            <p
              className={`mt-0.5 font-bold tabular-nums ${
                isDark ? 'text-[#60a5fa]' : 'text-[#2563eb]'
              }`}
            >
              {headsCount}
            </p>
          </div>
          <div className={`rounded-lg px-2 py-2 ${isDark ? 'bg-slate-900/70' : 'bg-slate-100/80'}`}>
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Sys Admins</p>
            <p
              className={`mt-0.5 font-bold tabular-nums ${
                isDark ? 'text-[#f472b6]' : 'text-[#db2777]'
              }`}
            >
              {sysAdminCount}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * CleanShot-framed SVG spline/bar telemetry graph built from actual document scan records.
 */
export function QuarantineTimelineChart({ docs }: { docs: DocumentRecord[] }) {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const ordered = useMemo(() => {
    return [...docs]
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(-12);
  }, [docs]);

  const cleanTotal = docs.filter((d) => d.scanStatus === 'CLEAN').length;
  const pendingTotal = docs.filter((d) => d.status === 'PENDING_SCAN').length;
  const infectedTotal = docs.filter((d) => d.scanStatus === 'INFECTED').length;

  const width = 560;
  const height = 188;
  const padX = 24;
  const padY = 24;
  const maxKb = Math.max(
    10,
    ...ordered.map((d) => Math.max(1, Math.round(d.sizeBytes / 1024)))
  );

  const points = useMemo(() => {
    if (ordered.length === 0) return [];
    return ordered.map((d, idx) => {
      const x =
        ordered.length === 1
          ? width / 2
          : padX + (idx / (ordered.length - 1)) * (width - padX * 2);
      const kb = Math.max(1, d.sizeBytes / 1024);
      const ratio = kb / maxKb;
      const y = height - padY - ratio * (height - padY * 2);
      return { x, y, doc: d, kb: Math.round(kb) };
    });
  }, [ordered, maxKb]);

  const pathD = useMemo(() => {
    if (points.length === 0) return '';
    if (points.length === 1) {
      return `M ${points[0].x - 28} ${points[0].y} L ${points[0].x + 28} ${points[0].y}`;
    }
    return points.reduce((acc, pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');
  }, [points]);

  const areaD = useMemo(() => {
    if (points.length < 2) return '';
    const last = points[points.length - 1];
    const first = points[0];
    return `${pathD} L ${last.x} ${height - padY} L ${first.x} ${height - padY} Z`;
  }, [pathD, points]);

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : null;

  return (
    <div className={isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel'}>
      <div className={`${isDark ? 'sdss-admin-card' : 'sdss-glass-card'} p-5 sm:p-6`}>
        <div
          className={`flex flex-wrap items-start justify-between gap-3 border-b pb-4 ${
            isDark ? 'border-slate-800/80' : 'border-slate-200/80'
          }`}
        >
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3b82f6]">
              <ShieldCheck size={15} weight="bold" aria-hidden="true" />
              <span>Intake volume & verdict trend</span>
            </div>
            <h2
              className={`mt-1 text-base font-bold tracking-tight ${
                isDark ? 'text-white' : 'text-[#0f172a]'
              }`}
            >
              Recent ClamAV scan payloads (KB)
            </h2>
          </div>
          <div
            className={`flex items-center gap-3 text-[11px] font-medium ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#22c55e]" /> Clean ({cleanTotal})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#f59e0b]" /> Pending ({pendingTotal})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#ef4444]" /> Infected ({infectedTotal})
            </span>
          </div>
        </div>

        {ordered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <svg width="240" height="84" viewBox="0 0 240 84" className="opacity-85" aria-hidden="true">
              <defs>
                <linearGradient id="empty-wave" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                  <stop offset="50%" stopColor="#6366f1" stopOpacity="0.75" />
                  <stop offset="100%" stopColor="#ec4899" stopOpacity="0.25" />
                </linearGradient>
              </defs>
              <line
                x1="12"
                y1="68"
                x2="228"
                y2="68"
                stroke={isDark ? '#1e293b' : '#cbd5e1'}
                strokeWidth="1.5"
              />
              <line
                x1="12"
                y1="42"
                x2="228"
                y2="42"
                stroke={isDark ? '#1e293b' : '#e2e8f0'}
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <path
                d="M 16 58 C 60 58, 72 28, 120 34 C 165 40, 182 18, 224 24"
                fill="none"
                stroke="url(#empty-wave)"
                strokeWidth="2.5"
                className="sdss-chart-line"
              />
            </svg>
            <p className={`mt-2 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Upload a document to plot live ClamAV payload size and verdict markers.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
              <defs>
                <linearGradient id="sdss-spline-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="55%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
                <linearGradient id="sdss-spline-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={isDark ? 'rgba(59, 130, 246, 0.36)' : 'rgba(37, 99, 235, 0.22)'} />
                  <stop offset="65%" stopColor={isDark ? 'rgba(99, 102, 241, 0.1)' : 'rgba(99, 102, 241, 0.06)'} />
                  <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((step) => {
                const y = height - padY - step * (height - padY * 2);
                return (
                  <line
                    key={step}
                    x1={padX}
                    y1={y}
                    x2={width - padX}
                    y2={y}
                    stroke={isDark ? 'rgba(51, 65, 85, 0.45)' : 'rgba(203, 213, 225, 0.75)'}
                    strokeDasharray="4 5"
                    strokeWidth="1"
                  />
                );
              })}

              <line
                x1={padX}
                y1={height - padY}
                x2={width - padX}
                y2={height - padY}
                stroke={isDark ? 'rgba(71, 85, 105, 0.7)' : 'rgba(148, 163, 184, 0.7)'}
                strokeWidth="1"
              />

              {areaD && <path d={areaD} fill="url(#sdss-spline-fill)" />}
              {pathD && (
                <path
                  d={pathD}
                  fill="none"
                  stroke="url(#sdss-spline-stroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="sdss-chart-line"
                />
              )}

              {points.map((pt, idx) => {
                const color =
                  pt.doc.scanStatus === 'CLEAN'
                    ? '#22c55e'
                    : pt.doc.scanStatus === 'INFECTED'
                    ? '#ef4444'
                    : '#f59e0b';
                const isHovered = hoveredIdx === idx;
                return (
                  <g
                    key={pt.doc.id}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={pt.x}
                      y1={pt.y}
                      x2={pt.x}
                      y2={height - padY}
                      stroke={
                        isHovered
                          ? isDark
                            ? 'rgba(148, 163, 184, 0.4)'
                            : 'rgba(100, 116, 139, 0.35)'
                          : 'transparent'
                      }
                      strokeDasharray="3 3"
                    />
                    <circle cx={pt.x} cy={pt.y} r={isHovered ? 10 : 7} fill={color} fillOpacity="0.18" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5 : 4}
                      fill={color}
                      stroke={isDark ? '#090d16' : '#ffffff'}
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>

            <div
              className={`mt-2 flex min-h-[28px] items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                isDark
                  ? 'border-slate-800/90 bg-slate-900/60'
                  : 'border-slate-200 bg-slate-50/90'
              }`}
            >
              {activePoint ? (
                <>
                  <span
                    className={`truncate font-medium ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                  >
                    {activePoint.doc.originalFileName}{' '}
                    <span className="font-mono text-[11px] text-slate-400">
                      ({activePoint.doc.referenceCode})
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-mono text-[11px] tabular-nums ${
                      isDark ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {activePoint.kb} KB - {activePoint.doc.scanStatus} -{' '}
                    {formatDateTime(activePoint.doc.createdAt)}
                  </span>
                </>
              ) : (
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                  Hover any submission marker above to inspect payload size and ClamAV verdict.
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Animated vector pipeline topology illustrating live Quarantine -> ClamAV -> Vault routing.
 */
export function ClamAvPipelineIllustration({
  cleanCount,
  pendingCount,
  infectedCount,
}: {
  cleanCount: number;
  pendingCount: number;
  infectedCount: number;
}) {
  const { isDark } = useTheme();

  return (
    <div className={isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel'}>
      <div
        className={`${
          isDark ? 'sdss-admin-card' : 'sdss-glass-card'
        } flex h-full flex-col justify-between p-5 sm:p-6`}
      >
        <div
          className={`border-b pb-4 ${
            isDark ? 'border-slate-800/80' : 'border-slate-200/80'
          }`}
        >
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#ec4899]">
            <ShieldWarning size={15} weight="bold" aria-hidden="true" />
            <span>Quarantine topology</span>
          </div>
          <h2
            className={`mt-1 text-base font-bold tracking-tight ${
              isDark ? 'text-white' : 'text-[#0f172a]'
            }`}
          >
            TCP INSTREAM isolation path
          </h2>
        </div>

        <div
          className={`my-4 rounded-xl border p-3.5 ${
            isDark
              ? 'border-slate-800/90 bg-[#090d16]/90'
              : 'border-slate-200 bg-slate-50/90'
          }`}
        >
          <svg
            viewBox="0 0 360 156"
            className="w-full"
            role="img"
            aria-label="Quarantine to ClamAV scan routing schematic"
          >
            <defs>
              <linearGradient id="pipe-blue" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#818cf8" />
              </linearGradient>
              <linearGradient id="pipe-green" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#22c55e" />
              </linearGradient>
              <linearGradient id="pipe-red" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>

            <path d="M 96 78 L 138 78" stroke="url(#pipe-blue)" strokeWidth="2.5" className="sdss-flow-dash" />
            <path d="M 222 68 C 242 68, 244 36, 264 36" fill="none" stroke="url(#pipe-green)" strokeWidth="2.5" className="sdss-flow-dash" />
            <path d="M 222 88 C 242 88, 244 120, 264 120" fill="none" stroke="url(#pipe-red)" strokeWidth="2.5" className="sdss-flow-dash" />

            {/* Node 1: quarantine/ */}
            <rect
              x="8"
              y="48"
              width="88"
              height="60"
              rx="12"
              fill={isDark ? '#0f172a' : '#fffbeb'}
              stroke="#f59e0b"
              strokeOpacity="0.65"
            />
            <text x="52" y="72" textAnchor="middle" fill={isDark ? '#fbbf24' : '#b45309'} fontSize="11" fontWeight="700">
              quarantine/
            </text>
            <text x="52" y="90" textAnchor="middle" fill={isDark ? '#cbd5e1' : '#475569'} fontSize="10" fontWeight="600">
              {pendingCount} held
            </text>

            {/* Node 2: ClamAV Engine */}
            <rect
              x="138"
              y="42"
              width="84"
              height="72"
              rx="14"
              fill={isDark ? '#172554' : '#2563eb'}
              stroke={isDark ? '#60a5fa' : '#1d4ed8'}
              strokeWidth="1.5"
            />
            <text x="180" y="72" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">
              ClamAV
            </text>
            <text x="180" y="89" textAnchor="middle" fill={isDark ? '#93c5fd' : '#dbeafe'} fontSize="10" fontFamily="monospace">
              TCP :3310
            </text>

            {/* Node 3A: uploads/ */}
            <rect
              x="264"
              y="12"
              width="88"
              height="48"
              rx="11"
              fill={isDark ? '#052e16' : '#ecfdf5'}
              stroke="#22c55e"
              strokeOpacity="0.65"
            />
            <text x="308" y="33" textAnchor="middle" fill={isDark ? '#4ade80' : '#15803d'} fontSize="11" fontWeight="700">
              uploads/
            </text>
            <text x="308" y="48" textAnchor="middle" fill={isDark ? '#e2e8f0' : '#334155'} fontSize="10" fontWeight="600">
              {cleanCount} clean
            </text>

            {/* Node 3B: Purge */}
            <rect
              x="264"
              y="96"
              width="88"
              height="48"
              rx="11"
              fill={isDark ? '#450a0a' : '#fef2f2'}
              stroke="#ef4444"
              strokeOpacity="0.65"
            />
            <text x="308" y="117" textAnchor="middle" fill={isDark ? '#f87171' : '#b91c1c'} fontSize="11" fontWeight="700">
              Purged
            </text>
            <text x="308" y="132" textAnchor="middle" fill={isDark ? '#e2e8f0' : '#334155'} fontSize="10" fontWeight="600">
              {infectedCount} blocked
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${
              isDark
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            <CheckCircle size={14} className="shrink-0" />
            <span className="truncate font-semibold tabular-nums">{cleanCount} Clean</span>
          </div>
          <div
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${
              isDark
                ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            <Warning size={14} className="shrink-0" />
            <span className="truncate font-semibold tabular-nums">{pendingCount} Hold</span>
          </div>
          <div
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${
              isDark
                ? 'border-red-500/25 bg-red-500/10 text-red-300'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <ShieldWarning size={14} className="shrink-0" />
            <span className="truncate font-semibold tabular-nums">{infectedCount} Threat</span>
          </div>
        </div>
      </div>
    </div>
  );
}
