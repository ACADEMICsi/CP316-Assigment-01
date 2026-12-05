import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle, ShieldCheck } from '@phosphor-icons/react';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  panelTitle?: string;
  panelSummary?: string;
}

const SECURITY_GUARANTEES = [
  '15-minute in-memory access token paired with HttpOnly SameSite=Strict refresh cookie',
  'Quarantine staging with ClamAV TCP INSTREAM verification before acceptance',
  'Department and position access control enforced at every endpoint',
];

export function AuthSplitLayout({
  title,
  subtitle,
  children,
  panelTitle = 'Controlled document intake for your organisation',
  panelSummary = 'Every submission is quarantined, scanned for malware with ClamAV, indexed with Apache Tika and Tesseract OCR, and recorded in the audit log.',
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-[100dvh] bg-white lg:grid lg:grid-cols-2">
      {/* Picture & Editorial Security Panel on the LEFT on desktop */}
      <aside className="relative hidden lg:order-1 lg:flex flex-col justify-between overflow-hidden border-r border-[#26344b] bg-[#090d16] p-12 text-white">
        {/* Artistic gradient aura behind panel */}
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full opacity-40 blur-3xl"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle, rgba(59, 130, 246, 0.55), rgba(236, 72, 153, 0.22) 60%, transparent 80%)',
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 h-[380px] w-[380px] rounded-full opacity-35 blur-3xl"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle, rgba(99, 102, 241, 0.45), rgba(59, 130, 246, 0.2) 65%, transparent 85%)',
          }}
        />

        <div className="relative z-10 flex items-center gap-2 text-xs font-semibold text-slate-300">
          <ShieldCheck size={16} className="text-[#60a5fa]" aria-hidden="true" />
          <span>Zero-Trust Document Perimeter</span>
        </div>

        {/* CleanShot-bordered photo showcase */}
        <div className="sdss-launch relative z-10 my-6" style={{ animationDelay: '100ms' }}>
          <div className="sdss-media-frame-dark">
            <div className="overflow-hidden rounded-[14px] border border-slate-700/60">
              <img
                src="/images/auth-panel.jpg"
                alt="Bright architectural workspace with neatly stacked archival document folders"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>
        </div>

        <div
          className="sdss-launch relative z-10 rounded-2xl border border-[#26344b] bg-[#0f172a]/90 p-6 shadow-2xl"
          style={{ animationDelay: '200ms' }}
        >
          <h2 className="text-lg font-bold leading-snug text-white">{panelTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{panelSummary}</p>

          <ul className="mt-4 space-y-2 border-t border-[#26344b] pt-4 text-xs text-slate-300">
            {SECURITY_GUARANTEES.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <CheckCircle size={15} className="mt-0.5 shrink-0 text-[#4ade80]" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Login / Auth Form on the RIGHT on desktop */}
      <div className="relative flex flex-col justify-between overflow-hidden px-6 py-8 sm:px-10 lg:order-2 lg:px-16">
        <div
          className="pointer-events-none absolute -right-28 -top-28 h-[340px] w-[340px] rounded-full opacity-25 blur-3xl"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle, rgba(59, 130, 246, 0.35), rgba(236, 72, 153, 0.18) 60%, transparent 80%)',
          }}
        />

        <header className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[#0f172a] no-underline rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563eb]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-[#1e293b] to-[#090d16] text-white shadow-sm">
              <ShieldCheck size={18} weight="regular" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight">SDSS</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748b] hover:text-[#0f172a] transition-colors"
          >
            <ArrowLeft size={14} weight="regular" aria-hidden="true" />
            <span>Back to overview</span>
          </Link>
        </header>

        <main className="sdss-launch relative z-10 mx-auto w-full max-w-[400px] py-10" style={{ animationDelay: '80ms' }}>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.025em] text-[#0f172a]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#64748b]">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </main>

        <footer className="relative z-10 text-xs text-[#64748b]">
          SDSS - Secure Document Submission System
        </footer>
      </div>
    </div>
  );
}
