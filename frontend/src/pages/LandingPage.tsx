import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Buildings,
  FileArrowUp,
  List,
  PlugsConnected,
  ShieldCheck,
  UserCheck,
  X,
} from '@phosphor-icons/react';
import { canManagePeople } from '../api/auth';
import { useAuth } from '../auth/AuthContext';

const ROLES = [
  {
    name: 'Department officers',
    icon: FileArrowUp,
    authNote: 'Submit (S) and Read (R) by collection',
    summary:
      'Procurement, Finance, Marketing, HR, and Construction staff upload contracts, invoices, tenders, and site records into their department collections and search only what they are permitted to read.',
  },
  {
    name: 'Department heads and HR',
    icon: Buildings,
    authNote: 'Manage (M) collections and onboard people',
    summary:
      'HR onboards employees into their department and position so default access applies immediately. Collection owners approve system permissions and extra time-bound grants.',
  },
  {
    name: 'System administrator',
    icon: UserCheck,
    authNote: 'Platform management without automatic read access',
    summary:
      'Manages accounts, activates approved external systems, monitors audit logs and component health, and cannot read confidential department documents without an explicit grant.',
  },
  {
    name: 'External company systems',
    icon: PlugsConnected,
    authNote: 'Expiring API key + X-On-Behalf-Of',
    summary:
      'Marketing, Finance, and Procurement applications upload files, verify deal or invoice numbers, and attach library documents to purchase orders by reference without storing duplicate copies.',
  },
];

const WORKFLOW_STEPS = [
  {
    order: '1',
    title: 'Submit',
    detail:
      'AccessPolicy checks department and collection permission first. Files up to 10 MB are stored in the SeaweedFS quarantine bucket.',
  },
  {
    order: '2',
    title: 'Scan',
    detail:
      'ClamAV scans every upload before it can be stored permanently. Infected files are deleted immediately and marked rejected.',
  },
  {
    order: '3',
    title: 'Extract',
    detail:
      'Clean files move to the SeaweedFS clean bucket. Apache Tika extracts digital text and Tesseract OCR reads scanned invoices and images.',
  },
  {
    order: '4',
    title: 'Notify',
    detail:
      'Metadata and text are indexed in PostgreSQL. Users receive ntfy alerts, submitting systems receive signed webhooks, and every action is audited.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const workspacePath = canManagePeople(user) ? '/admin/users' : '/dashboard';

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
              Departments and roles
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

          <div className="hidden md:flex items-center gap-4">
            {user ? (
              <Link
                to={workspacePath}
                className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-sm font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
              >
                Open workspace
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-sm font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
              >
                Log in
              </Link>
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
                Departments and roles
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
              <div className="mt-2 border-t border-[#ebebeb] pt-4">
                <Link
                  to={user ? workspacePath : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-5 text-base font-medium text-white"
                >
                  {user ? 'Open workspace' : 'Log in'}
                </Link>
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
                One central document library for every department
              </h1>
              <p className="mt-5 max-w-[50ch] text-base leading-relaxed text-[#3f3f3f]">
                Store client contracts, supplier invoices, tenders, site files, and staff records
                once. Every file is scanned for malware in quarantine, indexed for search, and
                shared strictly within department permissions.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={user ? workspacePath : '/login'}
                  className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
                >
                  {user ? 'Open workspace' : 'Log in'}
                </Link>
                <a
                  href="#workflow"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-[#222222] bg-white px-6 text-base font-medium text-[#222222] hover:bg-[#f7f7f7] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
                >
                  How it works
                </a>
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
                  Deny by default across six departments
                </h2>
                <p className="mt-3 text-base leading-relaxed text-[#6a6a6a]">
                  Accounts are created by HR or the system administrator, never by public sign-up.
                  Department and position determine collection access automatically.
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
                Six reused components sit behind dedicated Java interfaces so any service outage
                degrades safely without accepting unscanned files.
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
                  SeaweedFS quarantine buckets and ClamAV scanning
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#3f3f3f]">
                  Uploads land in the isolated SeaweedFS quarantine bucket under a generated
                  collection key before ClamAV inspects the byte stream. Infected files are
                  removed immediately.
                </p>
                <p className="mt-3 text-base leading-relaxed text-[#3f3f3f]">
                  If ClamAV is offline, files stay locked in quarantine as pending scan and cannot
                  be downloaded. If object storage is down, SDSS returns 503 and accepts nothing.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="order-2 lg:order-1 lg:col-span-6">
                <h2 className="text-[26px] font-semibold leading-snug tracking-tight text-[#222222]">
                  Searchable text and attach-by-reference links
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#3f3f3f]">
                  Apache Tika extracts embedded text from digital PDFs, DOCX, and TXT files, while
                  Tesseract OCR reads scanned supplier invoices and PNG or JPG images so Finance
                  and Procurement can search by deal or invoice number.
                </p>
                <p className="mt-3 text-base leading-relaxed text-[#3f3f3f]">
                  Internal systems attach stored documents to purchase orders or deals by
                  reference without creating duplicate copies. Unauthorized document IDs always
                  return 404.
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
                Company accounts are created by HR or IT
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[#3f3f3f]">
                New employees receive a one-time setup link tied to their department and position.
                Already active? Sign in to access your workspace.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4 lg:mt-0 lg:shrink-0">
              <Link
                to={user ? workspacePath : '/login'}
                className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
              >
                {user ? 'Open workspace' : 'Log in'}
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
                    Departments and roles
                  </a>
                </li>
                <li>
                  <a href="#workflow" className="hover:text-[#222222] transition-colors">
                    Processing pipeline
                  </a>
                </li>
                <li>
                  <a href="#capabilities" className="hover:text-[#222222] transition-colors">
                    Scanning, OCR, and links
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Account access</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#6a6a6a]">
                <li>
                  <Link to="/login" className="hover:text-[#222222] transition-colors">
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="hover:text-[#222222] transition-colors">
                    Reset password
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
                <li>PostgreSQL and SeaweedFS</li>
                <li>ClamAV malware scanner</li>
                <li>Apache Tika, Tesseract OCR, and ntfy</li>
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
