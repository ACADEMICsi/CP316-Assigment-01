import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Buildings,
  Check,
  Database,
  FileArrowUp,
  List,
  LockKey,
  PlugsConnected,
  Scan,
  ShieldCheck,
  UserCheck,
  X,
} from '@phosphor-icons/react';
import { canManagePeople } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { Reveal } from '../components/Reveal';

interface DepartmentAccessRow {
  code: string;
  name: string;
  leadSummary: string;
  permissions: Array<{
    collection: string;
    level: 'Manage (M)' | 'Submit (S)' | 'Read (R)';
    scope: string;
  }>;
}

const DEPARTMENTS: DepartmentAccessRow[] = [
  {
    code: 'MARKETING',
    name: 'Marketing',
    leadSummary: 'Owns client contracts and tender packages before project handover.',
    permissions: [
      { collection: 'Client Contracts', level: 'Manage (M)', scope: 'Upload, organize, approve grants' },
      { collection: 'Tenders', level: 'Manage (M)', scope: 'Manage tender submissions and versions' },
    ],
  },
  {
    code: 'SALES_PROCUREMENT',
    name: 'Sales and Procurement',
    leadSummary: 'Handles supplier invoices, purchase orders, and tender bids.',
    permissions: [
      { collection: 'Invoices and Purchase Orders', level: 'Manage (M)', scope: 'Store invoices and attach PO links' },
      { collection: 'Tenders', level: 'Submit (S)', scope: 'Submit bid proposals and inspect own files' },
      { collection: 'Project and Site Documents', level: 'Read (R)', scope: 'Verify site material specifications' },
    ],
  },
  {
    code: 'FINANCE',
    name: 'Finance',
    leadSummary: 'Audits financial records, signed contracts, and supplier invoices.',
    permissions: [
      { collection: 'Finance Records', level: 'Manage (M)', scope: 'Full lifecycle control of ledgers' },
      { collection: 'Client Contracts', level: 'Read (R)', scope: 'Verify deal values and payment terms' },
      { collection: 'Invoices and Purchase Orders', level: 'Read (R)', scope: 'Reconcile supplier billing' },
    ],
  },
  {
    code: 'HR',
    name: 'Human Resources',
    leadSummary: 'Onboards staff accounts and governs confidential employee records.',
    permissions: [
      { collection: 'Employee Files', level: 'Manage (M)', scope: 'Restricted personnel files and letters' },
    ],
  },
  {
    code: 'CONSTRUCTION',
    name: 'Construction',
    leadSummary: 'Maintains site drawings, inspections, and engineering submittals.',
    permissions: [
      { collection: 'Project and Site Documents', level: 'Manage (M)', scope: 'Site logs, safety plans, CAD exports' },
      { collection: 'Tenders', level: 'Read (R)', scope: 'Review technical scope of awarded bids' },
    ],
  },
  {
    code: 'EXECUTIVES',
    name: 'Executives',
    leadSummary: 'Cross-department read visibility for oversight and governance.',
    permissions: [
      { collection: 'Client Contracts', level: 'Read (R)', scope: 'Company contract portfolio' },
      { collection: 'Finance Records', level: 'Read (R)', scope: 'Financial reporting and audits' },
      { collection: 'Project and Site Documents', level: 'Read (R)', scope: 'Active site oversight' },
    ],
  },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Quarantine Intake',
    detail: 'AccessPolicy validates department permissions, then stages uploads up to 10 MB under generated UUID storage keys.',
    icon: FileArrowUp,
  },
  {
    step: '02',
    title: 'ClamAV Inspection',
    detail: 'Byte streams are scanned over TCP INSTREAM before promotion. Malware triggers immediate rejection and deletion.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Tika and OCR Extraction',
    detail: 'Clean digital PDFs, DOCX, and TXT files run through Apache Tika, while scans and images fall back to Tesseract OCR.',
    icon: Scan,
  },
  {
    step: '04',
    title: 'Audit and Dispatch',
    detail: 'Verified metadata indexes into PostgreSQL while ntfy alerts staff and every read or download records an audit event.',
    icon: Database,
  },
];

const INFRA_COMPONENTS = [
  { name: 'PostgreSQL 17', protocol: 'JDBC :5432', role: 'Users, permissions, metadata' },
  { name: 'SeaweedFS 4.56', protocol: 'S3 HTTP :8333', role: 'Quarantine and clean buckets' },
  { name: 'ClamAV 1.5.5', protocol: 'TCP INSTREAM :3310', role: 'Real-time malware engine' },
  { name: 'Apache Tika 3.4', protocol: 'REST :9998', role: 'Digital document extraction' },
  { name: 'Tesseract 5.5', protocol: 'REST :8884', role: 'OCR for scans and images' },
  { name: 'ntfy v2.38', protocol: 'REST :8090', role: 'Status alert dispatch' },
];

export function LandingPage() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedDeptCode, setSelectedDeptCode] = useState('SALES_PROCUREMENT');

  const workspacePath = canManagePeople(user) ? '/admin/users' : '/dashboard';
  const activeDept = DEPARTMENTS.find((d) => d.code === selectedDeptCode) ?? DEPARTMENTS[0];

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-white text-[#0f172a]">
      {/* Artistic Gradient Mesh & Architectural Grid Backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[760px] overflow-hidden" aria-hidden="true">
        <div
          className="sdss-aurora-drift absolute -left-32 -top-24 h-[460px] w-[560px] rounded-full opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, rgba(59, 130, 246, 0.38), rgba(99, 102, 241, 0.16) 55%, transparent 75%)',
          }}
        />
        <div
          className="sdss-aurora-drift absolute right-[-120px] top-12 h-[500px] w-[620px] rounded-full opacity-40 blur-3xl"
          style={{
            animationDelay: '-5s',
            background:
              'radial-gradient(circle at 60% 40%, rgba(236, 72, 153, 0.28), rgba(59, 130, 246, 0.24) 55%, transparent 78%)',
          }}
        />
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.38]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="sdss-hero-grid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(148, 163, 184, 0.2)" strokeWidth="1" />
            </pattern>
            <radialGradient id="sdss-grid-fade" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="white" stopOpacity="1" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="sdss-grid-mask">
              <rect width="100%" height="100%" fill="url(#sdss-grid-fade)" />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="url(#sdss-hero-grid)" mask="url(#sdss-grid-mask)" />
        </svg>
      </div>

      {/* Sticky Header */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[#0f172a] no-underline rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563eb]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-[#1e293b] to-[#090d16] text-white shadow-sm ring-1 ring-slate-900/15">
              <ShieldCheck size={18} weight="regular" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight">SDSS</span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            <a
              href="#access-matrix"
              className="text-sm font-medium text-[#475569] hover:text-[#0f172a] transition-colors"
            >
              Access matrix
            </a>
            <a
              href="#pipeline"
              className="text-sm font-medium text-[#475569] hover:text-[#0f172a] transition-colors"
            >
              Verification pipeline
            </a>
            <a
              href="#security"
              className="text-sm font-medium text-[#475569] hover:text-[#0f172a] transition-colors"
            >
              Architecture
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to={user ? workspacePath : '/login'}
              className="sdss-btn-3d h-9 px-4 text-sm"
            >
              <span>{user ? 'Open workspace' : 'Log in'}</span>
              <ArrowRight size={15} weight="bold" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0f172a] md:hidden"
          >
            {mobileMenuOpen ? <X size={18} weight="regular" /> : <List size={18} weight="regular" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-b border-slate-200 bg-white px-6 py-5 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-3">
              <a
                href="#access-matrix"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-[#0f172a]"
              >
                Access matrix
              </a>
              <a
                href="#pipeline"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-[#0f172a]"
              >
                Verification pipeline
              </a>
              <a
                href="#security"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-[#0f172a]"
              >
                Architecture
              </a>
              <div className="pt-3 border-t border-slate-200">
                <Link
                  to={user ? workspacePath : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="sdss-btn-3d h-11 w-full text-sm"
                >
                  {user ? 'Open workspace' : 'Log in'}
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* Asymmetric Launch Hero */}
        <section className="mx-auto max-w-[1280px] px-6 pt-10 pb-16 lg:px-8 lg:pt-16 lg:pb-22">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <div className="sdss-launch" style={{ animationDelay: '40ms' }}>
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1 text-xs font-semibold text-[#1d4ed8] shadow-xs">
                  <LockKey size={14} weight="bold" aria-hidden="true" />
                  Central Construction Document Library
                </span>
              </div>

              <h1
                className="sdss-launch mt-5 text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#0f172a] sm:text-[44px] lg:text-[50px]"
                style={{ animationDelay: '120ms' }}
              >
                One secure vault for{' '}
                <span className="bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#ec4899] bg-clip-text text-transparent">
                  every department file
                </span>
              </h1>

              <p
                className="sdss-launch mt-5 max-w-[46ch] text-base leading-relaxed text-[#334155]"
                style={{ animationDelay: '200ms' }}
              >
                Store contracts, supplier invoices, tenders, and site records once. Every file is
                scanned by ClamAV in quarantine before anyone can view or download it.
              </p>

              <div
                className="sdss-launch mt-8 flex flex-wrap items-center gap-3.5"
                style={{ animationDelay: '280ms' }}
              >
                <Link
                  to={user ? workspacePath : '/login'}
                  className="sdss-btn-3d h-11 px-5 text-sm"
                >
                  <span>{user ? 'Open workspace' : 'Log in'}</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </Link>
                <a
                  href="#pipeline"
                  className="sdss-btn-3d-secondary h-11 px-5 text-sm"
                >
                  How it works
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="sdss-launch sdss-media-frame" style={{ animationDelay: '220ms' }}>
                <div className="overflow-hidden rounded-[14px] border border-slate-900/10 bg-[#0b1220]">
                  <div className="flex items-center justify-between border-b border-slate-800 bg-[#0f172a] px-4 py-2.5 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="font-mono text-slate-300">sdss-vault / quarantine-verified</span>
                    <span className="font-mono text-emerald-400">ClamAV Active</span>
                  </div>
                  <img
                    src="/images/hero-workspace.jpg"
                    alt="Modern sunlit workspace with neatly stacked archival document folders beside a laptop"
                    className="aspect-[16/10] w-full object-cover"
                  />
                  <div className="grid grid-cols-2 divide-x divide-y divide-[#243247] border-t border-[#243247] bg-[#0b1220] text-xs text-slate-300 sm:grid-cols-4 sm:divide-y-0">
                    <div className="px-4 py-3">
                      <p className="text-[11px] text-slate-400">Max Payload</p>
                      <p className="mt-0.5 font-semibold text-white tabular-nums">10 MB</p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-[11px] text-slate-400">Quarantine Engine</p>
                      <p className="mt-0.5 font-semibold text-white">ClamAV TCP</p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-[11px] text-slate-400">Access Policy</p>
                      <p className="mt-0.5 font-semibold text-white">Deny by default</p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-[11px] text-slate-400">Blocked Access</p>
                      <p className="mt-0.5 font-mono font-semibold text-[#60a5fa]">HTTP 404</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6 Reused Components Strip */}
        <section className="border-y border-slate-200/80 bg-[#f8fafc]/90">
          <div className="mx-auto max-w-[1280px] px-6 py-8 lg:px-8">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {INFRA_COMPONENTS.map((item, idx) => (
                <Reveal key={item.name} delayMs={idx * 50}>
                  <div className="h-full rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-transform duration-200 hover:-translate-y-0.5">
                    <p className="text-xs font-bold text-[#0f172a]">{item.name}</p>
                    <p className="mt-1 font-mono text-[11px] font-medium text-[#2563eb]">{item.protocol}</p>
                    <p className="mt-1.5 text-[11px] leading-4 text-[#64748b]">{item.role}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Dark-Mode Department & Collection Access Matrix (beehiiv-inspired high contrast dark section) */}
        <section id="access-matrix" className="relative overflow-hidden bg-[#090d16] py-20 text-white">
          <div
            className="pointer-events-none absolute -right-24 top-0 h-[420px] w-[520px] rounded-full opacity-30 blur-3xl"
            aria-hidden="true"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.45), rgba(236, 72, 153, 0.25) 55%, transparent 80%)',
            }}
          />

          <div className="relative mx-auto max-w-[1280px] px-6 lg:px-8">
            <Reveal>
              <div className="max-w-2xl">
                <h2 className="text-[30px] font-extrabold leading-tight tracking-[-0.025em] text-white sm:text-[34px]">
                  Department permissions,{' '}
                  <span className="bg-gradient-to-r from-[#60a5fa] to-[#f472b6] bg-clip-text text-transparent">
                    enforced by default
                  </span>
                </h2>
                <p className="mt-3 text-base leading-relaxed text-slate-300">
                  Accounts are issued strictly by HR or IT. Select any department to inspect its
                  live collection rights.
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={100}>
              <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1">
                  {DEPARTMENTS.map((dept) => {
                    const active = dept.code === activeDept.code;
                    return (
                      <button
                        key={dept.code}
                        type="button"
                        onClick={() => setSelectedDeptCode(dept.code)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-[#3b82f6] bg-gradient-to-r from-[#2563eb]/25 to-[#1d4ed8]/10 text-white shadow-[0_0_0_1px_rgba(59,130,246,0.4)]'
                            : 'border-[#26344b] bg-[#0f172a] text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Buildings size={16} weight="regular" aria-hidden="true" />
                          <span>{dept.name}</span>
                        </span>
                        {active && <Check size={15} weight="bold" className="text-[#60a5fa]" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-[#26344b] bg-[#0f172a] p-6 shadow-2xl lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#26344b] pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-white">{activeDept.name}</h3>
                      <p className="mt-1 text-sm text-slate-300">{activeDept.leadSummary}</p>
                    </div>
                    <span className="rounded-md border border-[#334155] bg-[#182235] px-2.5 py-1 font-mono text-xs font-medium text-[#93c5fd]">
                      {activeDept.code}
                    </span>
                  </div>

                  <div className="mt-5 space-y-3">
                    {activeDept.permissions.map((perm) => (
                      <div
                        key={perm.collection}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-[#26344b] bg-[#090d16]/80 px-4 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-semibold text-white">{perm.collection}</p>
                          <p className="mt-0.5 text-xs text-slate-400">{perm.scope}</p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                            perm.level.startsWith('Manage')
                              ? 'border-blue-500/40 bg-blue-500/15 text-[#60a5fa]'
                              : perm.level.startsWith('Submit')
                              ? 'border-amber-500/40 bg-amber-500/15 text-[#fbbf24]'
                              : 'border-emerald-500/40 bg-emerald-500/15 text-[#4ade80]'
                          }`}
                        >
                          {perm.level}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-[#26344b] pt-4 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck size={14} className="text-[#60a5fa]" aria-hidden="true" />
                      Admins manage the platform without automatic read access
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <PlugsConnected size={14} className="text-[#60a5fa]" aria-hidden="true" />
                      External systems honor X-On-Behalf-Of narrowing
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Sequential Verification Pipeline */}
        <section id="pipeline" className="border-b border-slate-200/80 bg-[#f8fafc] py-20">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
            <Reveal>
              <div className="max-w-2xl">
                <h2 className="text-[30px] font-extrabold leading-tight tracking-[-0.025em] text-[#0f172a]">
                  Four progressive stages from{' '}
                  <span className="text-[#2563eb]">upload to verified vault</span>
                </h2>
                <p className="mt-3 text-base leading-relaxed text-[#334155]">
                  Every reused component sits behind a Java port interface so outages fail safely
                  without accepting unscanned documents.
                </p>
              </div>
            </Reveal>

            <ol className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.step} delayMs={idx * 85}>
                    <li className="h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-transform duration-200 hover:-translate-y-1">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-7 items-center rounded-md bg-blue-50 px-2 font-mono text-xs font-bold text-[#2563eb] tabular-nums">
                          {item.step}
                        </span>
                        <Icon size={19} weight="regular" className="text-[#64748b]" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-[#0f172a]">{item.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#334155]">{item.detail}</p>
                    </li>
                  </Reveal>
                );
              })}
            </ol>
          </div>
        </section>

        {/* CleanShot-Framed Feature Showcases */}
        <section id="security" className="relative py-20">
          <div
            className="pointer-events-none absolute left-1/2 top-24 -z-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full opacity-30 blur-3xl"
            aria-hidden="true"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(59, 130, 246, 0.28), rgba(236, 72, 153, 0.16) 55%, transparent 78%)',
            }}
          />

          <div className="relative mx-auto max-w-[1280px] space-y-20 px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-6">
                <Reveal scale>
                  <div className="sdss-media-frame">
                    <div className="overflow-hidden rounded-[14px] border border-slate-900/10 bg-white">
                      <img
                        src="/images/feature-scan.jpg"
                        alt="Neatly arranged archival dossiers and steel inspection clip on a daylight desk"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </div>
                  </div>
                </Reveal>
              </div>
              <div className="lg:col-span-6">
                <Reveal delayMs={100}>
                  <h2 className="text-[28px] font-extrabold leading-snug tracking-[-0.025em] text-[#0f172a]">
                    Quarantine isolation and ClamAV byte-stream scanning
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#334155]">
                    Files never enter permanent storage on upload. Each submission is staged under a
                    generated UUID key in quarantine while ClamAV inspects the stream.
                  </p>
                  <p className="mt-3 text-base leading-relaxed text-[#334155]">
                    If malware is detected, the file is purged and marked REJECTED. If ClamAV is
                    unavailable, the file remains locked in quarantine as PENDING_SCAN with
                    downloads blocked.
                  </p>
                </Reveal>
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="order-2 lg:order-1 lg:col-span-6">
                <Reveal delayMs={100}>
                  <h2 className="text-[28px] font-extrabold leading-snug tracking-[-0.025em] text-[#0f172a]">
                    Digital extraction, OCR fallback, and reference links
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#334155]">
                    Apache Tika extracts embedded text from PDF, DOCX, and TXT files, while
                    Tesseract OCR reads scanned supplier invoices and PNG or JPG images.
                  </p>
                  <p className="mt-3 text-base leading-relaxed text-[#334155]">
                    Internal systems attach existing documents to deals or purchase orders by
                    reference without duplicating files, and unauthorized IDs always return 404.
                  </p>
                </Reveal>
              </div>
              <div className="order-1 lg:order-2 lg:col-span-6">
                <Reveal scale>
                  <div className="sdss-media-frame">
                    <div className="overflow-hidden rounded-[14px] border border-slate-900/10 bg-white">
                      <img
                        src="/images/feature-ocr-search.jpg"
                        alt="Printed business forms in a paper tray beside a digital search tablet"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </div>
                  </div>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA Band */}
        <section className="mx-auto max-w-[1280px] px-6 pb-20 lg:px-8">
          <Reveal>
            <div className="relative overflow-hidden rounded-2xl border border-[#26344b] bg-[#090d16] px-6 py-10 text-white shadow-2xl sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-8">
              <div
                className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full opacity-35 blur-3xl"
                aria-hidden="true"
                style={{
                  background: 'radial-gradient(circle, rgba(59,130,246,0.55), rgba(236,72,153,0.3) 60%, transparent)',
                }}
              />
              <div className="relative max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-tight">
                  Company accounts are issued by HR or IT
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  New staff receive a single-use setup link bound to their department and position.
                  Already active? Sign in to open your document workspace.
                </p>
              </div>
              <div className="relative mt-6 lg:mt-0 lg:shrink-0">
                <Link
                  to={user ? workspacePath : '/login'}
                  className="sdss-btn-3d h-11 px-5 text-sm"
                >
                  <span>{user ? 'Open workspace' : 'Log in'}</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-[1280px] px-6 py-12 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="text-sm font-bold text-[#0f172a]">Platform</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#64748b]">
                <li>
                  <a href="#access-matrix" className="hover:text-[#0f172a] transition-colors">
                    Access matrix
                  </a>
                </li>
                <li>
                  <a href="#pipeline" className="hover:text-[#0f172a] transition-colors">
                    Verification pipeline
                  </a>
                </li>
                <li>
                  <a href="#security" className="hover:text-[#0f172a] transition-colors">
                    Quarantine and OCR
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0f172a]">Account access</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#64748b]">
                <li>
                  <Link to="/login" className="hover:text-[#0f172a] transition-colors">
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="hover:text-[#0f172a] transition-colors">
                    Reset password
                  </Link>
                </li>
                <li>
                  <Link to="/set-password" className="hover:text-[#0f172a] transition-colors">
                    Complete account setup
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0f172a]">Integrated components</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#64748b]">
                <li>PostgreSQL 17 and SeaweedFS 4.56</li>
                <li>ClamAV TCP malware scanner</li>
                <li>Apache Tika, Tesseract OCR, and ntfy</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-200 pt-6 text-xs text-[#64748b]">
            SDSS - Secure Document Submission System
          </div>
        </div>
      </footer>
    </div>
  );
}
