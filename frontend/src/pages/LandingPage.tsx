import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileArrowUp,
  List,
  PlugsConnected,
  ShieldCheck,
  UserCheck,
  X,
} from '@phosphor-icons/react';
import { useAuth } from '../auth/AuthContext';

const ROLES = [
  {
    name: 'Staff',
    icon: FileArrowUp,
    authNote: 'Approved account login',
    summary:
      'Upload PDF, DOCX, TXT, PNG, and JPG documents, track scan and extraction progress, and search or download accepted files owned by their account.',
  },
  {
    name: 'Administrator',
    icon: UserCheck,
    authNote: 'Role-protected workspace',
    summary:
      'Verify identity before approving access requests, issue one-time setup and password reset links, manage API keys, and monitor audit trails and component health.',
  },
  {
    name: 'External systems',
    icon: PlugsConnected,
    authNote: 'REST API key + HMAC webhook',
    summary:
      'Connect HR, finance, or internal software directly to the REST API using administrator-issued API keys to submit files, poll statuses, and receive signed webhooks.',
  },
];

const WORKFLOW_STEPS = [
  {
    order: '1',
    title: 'Submit',
    detail:
      'Authenticated staff or external services send files up to 10 MB. File type, size, and ownership are checked before intake.',
  },
  {
    order: '2',
    title: 'Scan',
    detail:
      'Every upload lands in quarantine and is streamed to ClamAV. Infected files are deleted immediately and marked rejected.',
  },
  {
    order: '3',
    title: 'Extract',
    detail:
      'Apache Tika extracts embedded text from digital files. Scanned PDFs and images automatically fall back to Tesseract OCR.',
  },
  {
    order: '4',
    title: 'Notify',
    detail:
      'Clean files are stored in PostgreSQL for search. Users receive ntfy alerts, external clients receive signed webhooks, and every action is audited.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] bg-white text-[#222222]">
      <header className="sticky top-0 z-30 h-20 border-b border-[#ebebeb] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[#222222] no-underline rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222]"
          >
            <ShieldCheck size={24} weight="regular" className="text-[#e00b41]" aria-hidden="true" />
            <span className="text-base font-semibold tracking-tight">SDSS</span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            <a
              href="#roles"
              className="text-sm font-medium text-[#6a6a6a] hover:text-[#222222] transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222]"
            >
              Roles
            </a>
            <a
              href="#workflow"
              className="text-sm font-medium text-[#6a6a6a] hover:text-[#222222] transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222]"
            >
              How it works
            </a>
            <a
              href="#capabilities"
              className="text-sm font-medium text-[#6a6a6a] hover:text-[#222222] transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222]"
            >
              Capabilities
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-5">
            {user ? (
              <Link
                to={user.role === 'ADMIN' ? '/admin/access-requests' : '/dashboard'}
                className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-sm font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
              >
                Open workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-[#222222] hover:underline rounded px-2 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
                >
                  Log in
                </Link>
                <Link
                  to="/request-access"
                  className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-5 text-sm font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
                >
                  Request access
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#dddddd] text-[#222222] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
          >
            {mobileMenuOpen ? <X size={20} weight="regular" /> : <List size={20} weight="regular" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-b border-[#ebebeb] bg-white px-6 py-5 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-3">
              <a
                href="#roles"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[#222222]"
              >
                Roles
              </a>
              <a
                href="#workflow"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[#222222]"
              >
                How it works
              </a>
              <a
                href="#capabilities"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[#222222]"
              >
                Capabilities
              </a>
              <div className="mt-2 flex flex-col gap-3 border-t border-[#ebebeb] pt-4">
                {user ? (
                  <Link
                    to={user.role === 'ADMIN' ? '/admin/access-requests' : '/dashboard'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-5 text-base font-medium text-white"
                  >
                    Open workspace
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex h-12 items-center justify-center rounded-lg border border-[#222222] px-5 text-base font-medium text-[#222222]"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/request-access"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-5 text-base font-medium text-white"
                    >
                      Request access
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main>
        <section className="mx-auto max-w-[1280px] px-6 py-12 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <h1 className="text-[32px] font-semibold leading-[1.16] tracking-[-0.02em] text-[#222222] sm:text-[40px] lg:text-[44px]">
                Scan, index, and route every submitted document
              </h1>
              <p className="mt-5 max-w-[50ch] text-base leading-relaxed text-[#3f3f3f]">
                Staff and internal applications send files through a single controlled intake
                service. Every document is checked for malware in quarantine, extracted into
                searchable text, and logged before storage.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/request-access"
                  className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
                >
                  Request access
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-[#222222] bg-white px-6 text-base font-medium text-[#222222] hover:bg-[#f7f7f7] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
                >
                  Log in
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7]">
                <img
                  src="/images/hero-workspace.jpg"
                  alt="Modern sunlit workspace with neatly stacked archival document folders beside a laptop"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="roles" className="border-t border-[#ebebeb] py-16 lg:py-20">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-4">
                <h2 className="text-[26px] font-semibold leading-snug tracking-tight text-[#222222]">
                  Built around clear roles
                </h2>
                <p className="mt-3 text-base leading-relaxed text-[#6a6a6a]">
                  Accounts are never open to public self-registration. Administrators approve
                  every person and issue separate keys for connected systems.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-[#ebebeb] border-t border-[#ebebeb] lg:border-t-0">
                {ROLES.map((role) => {
                  const Icon = role.icon;
                  return (
                    <div
                      key={role.name}
                      className="flex flex-col gap-4 py-6 first:pt-0 sm:flex-row sm:items-start sm:gap-6"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#f7f7f7] text-[#222222]">
                        <Icon size={20} weight="regular" aria-hidden="true" />
                      </div>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-lg font-semibold text-[#222222]">{role.name}</h3>
                          <span className="text-xs font-medium text-[#6a6a6a]">{role.authNote}</span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[#3f3f3f]">{role.summary}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="bg-[#f7f7f7] py-16 lg:py-20">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
            <div className="max-w-xl">
              <h2 className="text-[26px] font-semibold leading-snug tracking-tight text-[#222222]">
                How a document moves through SDSS
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#6a6a6a]">
                Each external component sits behind a dedicated service interface so failures
                degrade safely without accepting unscanned files.
              </p>
            </div>

            <ol className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((step) => (
                <li
                  key={step.title}
                  className="rounded-[14px] border border-[#ebebeb] bg-white p-6"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#f2f2f2] text-sm font-semibold text-[#222222] tabular-nums">
                    {step.order}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-[#222222]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#3f3f3f]">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="capabilities" className="py-16 lg:py-24">
          <div className="mx-auto max-w-[1280px] space-y-20 px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7]">
                  <img
                    src="/images/feature-scan.jpg"
                    alt="Neatly arranged archival dossiers and steel inspection clip on a daylight desk"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
              <div className="lg:col-span-6">
                <h2 className="text-[26px] font-semibold leading-snug tracking-tight text-[#222222]">
                  Quarantine scanning before storage
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#3f3f3f]">
                  Files never touch permanent storage until ClamAV returns a clean verdict.
                  Infected uploads are deleted from quarantine immediately and recorded as
                  rejected.
                </p>
                <p className="mt-3 text-base leading-relaxed text-[#3f3f3f]">
                  If the scanner is temporarily unreachable, files remain locked in quarantine
                  under pending scan status and cannot be downloaded until inspection finishes.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="order-2 lg:order-1 lg:col-span-6">
                <h2 className="text-[26px] font-semibold leading-snug tracking-tight text-[#222222]">
                  Searchable text across digital files and scans
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#3f3f3f]">
                  Clean PDF, DOCX, and TXT files pass through Apache Tika to index embedded
                  content for instant search by filename or body text.
                </p>
                <p className="mt-3 text-base leading-relaxed text-[#3f3f3f]">
                  When a staff member uploads a scanned PDF without a text layer or submits a
                  PNG or JPG image, SDSS routes the pages to its dedicated Tesseract OCR server
                  automatically.
                </p>
              </div>
              <div className="order-1 lg:order-2 lg:col-span-6">
                <div className="overflow-hidden rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7]">
                  <img
                    src="/images/feature-ocr-search.jpg"
                    alt="Printed business forms in a paper tray beside a digital search tablet"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1280px] px-6 pb-20 lg:px-8">
          <div className="rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7] px-6 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-8">
            <div className="max-w-xl">
              <h2 className="text-[24px] font-semibold leading-snug text-[#222222]">
                Need access to submit or manage documents
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[#3f3f3f]">
                Submit an access request with your department and reason. Once an administrator
                verifies your details, they will send you a one-time setup link.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4 lg:mt-0 lg:shrink-0">
              <Link
                to="/request-access"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
              >
                Request access
              </Link>
              <Link
                to="/login"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-[#222222] bg-white px-6 text-base font-medium text-[#222222] hover:bg-[#f2f2f2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
              >
                Log in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#ebebeb] bg-white">
        <div className="mx-auto max-w-[1280px] px-6 py-12 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Platform</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#6a6a6a]">
                <li>
                  <a href="#roles" className="hover:text-[#222222] transition-colors">
                    User roles
                  </a>
                </li>
                <li>
                  <a href="#workflow" className="hover:text-[#222222] transition-colors">
                    Processing pipeline
                  </a>
                </li>
                <li>
                  <a href="#capabilities" className="hover:text-[#222222] transition-colors">
                    Scanning and OCR
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Access</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#6a6a6a]">
                <li>
                  <Link to="/login" className="hover:text-[#222222] transition-colors">
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/request-access" className="hover:text-[#222222] transition-colors">
                    Request access
                  </Link>
                </li>
                <li>
                  <Link to="/set-password" className="hover:text-[#222222] transition-colors">
                    Complete account setup
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Integrated components</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#6a6a6a]">
                <li>ClamAV malware scanner</li>
                <li>Apache Tika and Tesseract OCR</li>
                <li>PostgreSQL and ntfy</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-[#ebebeb] pt-6 text-xs text-[#6a6a6a]">
            SDSS - Secure Document Submission System
          </div>
        </div>
      </footer>
    </div>
  );
}
