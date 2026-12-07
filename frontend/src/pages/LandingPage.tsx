import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  List,
  X,
} from '@phosphor-icons/react';
import { canManagePeople } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

interface DepartmentProfile {
  id: string;
  name: string;
  headline: string;
  summary: string;
  collections: Array<{
    name: string;
    access: 'Full control' | 'Upload own files' | 'View and download';
    detail: string;
  }>;
}

const DEPARTMENTS: DepartmentProfile[] = [
  {
    id: 'marketing',
    name: 'Marketing',
    headline: 'Keep client contracts and tender packs in one clear place',
    summary:
      'Store signed client agreements and tender submissions once, then approve read access for finance or partner teams whenever a project moves forward.',
    collections: [
      {
        name: 'Client Contracts',
        access: 'Full control',
        detail: 'Upload, organize, link to client records, and approve access requests',
      },
      {
        name: 'Tenders',
        access: 'Full control',
        detail: 'Manage bid packages and review files submitted by procurement',
      },
    ],
  },
  {
    id: 'procurement',
    name: 'Sales and Procurement',
    headline: 'Tie every supplier invoice directly to its purchase order',
    summary:
      'Collect supplier invoices and quotations without losing files in email threads. Link each document to its purchase order number so finance can verify it in seconds.',
    collections: [
      {
        name: 'Invoices and Purchase Orders',
        access: 'Full control',
        detail: 'Store supplier billing and attach purchase order references',
      },
      {
        name: 'Tenders',
        access: 'Upload own files',
        detail: 'Submit bid proposals while keeping drafts private from other bidders',
      },
      {
        name: 'Project and Site Documents',
        access: 'View and download',
        detail: 'Check site specifications before ordering materials',
      },
    ],
  },
  {
    id: 'finance',
    name: 'Finance',
    headline: 'Verify contracts and invoices without chasing other teams',
    summary:
      'Search across approved contracts, supplier invoices, and internal ledgers from a single workspace, including scanned paper receipts.',
    collections: [
      {
        name: 'Finance Records',
        access: 'Full control',
        detail: 'Maintain ledgers, audit packs, and monthly statements',
      },
      {
        name: 'Client Contracts',
        access: 'View and download',
        detail: 'Confirm payment schedules and agreed deal terms',
      },
      {
        name: 'Invoices and Purchase Orders',
        access: 'View and download',
        detail: 'Reconcile supplier billing against signed purchase orders',
      },
    ],
  },
  {
    id: 'hr',
    name: 'Human Resources',
    headline: 'Protect personnel records and keep staff access current',
    summary:
      'Keep confidential employee documents restricted strictly to HR. When someone joins, transfers departments, or leaves the company, their library access updates immediately.',
    collections: [
      {
        name: 'Employee Files',
        access: 'Full control',
        detail: 'Private employment letters, ID copies, and confidential HR records',
      },
    ],
  },
  {
    id: 'construction',
    name: 'Construction',
    headline: 'Store site drawings, safety plans, and inspection sheets cleanly',
    summary:
      'Upload site reports and photographed inspection sheets from the office or field. Every document is checked before storage and indexed for fast lookup.',
    collections: [
      {
        name: 'Project and Site Documents',
        access: 'Full control',
        detail: 'Site logs, safety plans, inspection sheets, and engineering files',
      },
      {
        name: 'Tenders',
        access: 'View and download',
        detail: 'Review technical scope on awarded project bids',
      },
    ],
  },
  {
    id: 'executives',
    name: 'Executives',
    headline: 'Clear company-wide visibility without clutter',
    summary:
      'Review active client contracts, financial records, and site progress in read-only view, with every access and download recorded for accountability.',
    collections: [
      {
        name: 'Client Contracts',
        access: 'View and download',
        detail: 'Oversight across active client agreements',
      },
      {
        name: 'Finance Records',
        access: 'View and download',
        detail: 'Financial reporting and audit readiness',
      },
      {
        name: 'Project and Site Documents',
        access: 'View and download',
        detail: 'Direct visibility into ongoing site documentation',
      },
    ],
  },
];

const DEVELOPER_STEPS = [
  {
    step: '1',
    title: 'Apply online',
    detail: 'Describe your software, choose the collections it needs, and add a callback address if you want status updates.',
  },
  {
    step: '2',
    title: 'Collection owner review',
    detail: 'The department responsible for each document collection reviews and approves the request before access is granted.',
  },
  {
    step: '3',
    title: 'Scoped, expiring credentials',
    detail: 'Receive a dedicated API key with clear expiry, rotation, and revocation controls inside your developer portal.',
  },
  {
    step: '4',
    title: 'Act on behalf of signed-in staff',
    detail: 'Connect accounting, HR, or project tools while respecting every employee’s own permissions and receiving signed delivery confirmations.',
  },
];

function accessBadgeStyle(access: DepartmentProfile['collections'][number]['access']): string {
  if (access === 'Full control') {
    return 'border-[#222222] bg-[#222222] text-white';
  }
  if (access === 'Upload own files') {
    return 'border-[#d4d4d4] bg-[#f4f3f0] text-[#222222]';
  }
  return 'border-[#dddddd] bg-white text-[#484848]';
}

export function LandingPage() {
  const { user } = useAuth();
  const [selectedDeptId, setSelectedDeptId] = useState<string>(DEPARTMENTS[0].id);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeDepartment =
    DEPARTMENTS.find((dept) => dept.id === selectedDeptId) ?? DEPARTMENTS[0];

  const workspacePath =
    user?.role === 'DEVELOPER'
      ? '/developer-portal'
      : canManagePeople(user)
      ? '/admin/users'
      : '/dashboard';

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-white text-[#222222] antialiased">
      {/* Quiet Sticky Navigation */}
      <header className="sticky top-0 z-30 h-[72px] border-b border-[#ebebeb] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center rounded-lg no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222]"
          >
            <BrandLogo size="sm" subtitle="Document Library" />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
            <a
              href="#problems"
              className="text-sm font-medium text-[#484848] transition-colors hover:text-[#222222]"
            >
              Why SDSS
            </a>
            <a
              href="#teams"
              className="text-sm font-medium text-[#484848] transition-colors hover:text-[#222222]"
            >
              For teams
            </a>
            <a
              href="#developers"
              className="text-sm font-medium text-[#484848] transition-colors hover:text-[#222222]"
            >
              For developers
            </a>
          </nav>

          <div className="hidden items-center md:flex">
            <Link
              to={user ? workspacePath : '/login'}
              className="sdss-btn-3d h-10 px-5 text-sm no-underline"
            >
              {user ? 'Open workspace' : 'Log in'}
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#dddddd] bg-white text-[#222222] md:hidden"
          >
            {mobileMenuOpen ? <X size={20} weight="regular" /> : <List size={20} weight="regular" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-b border-[#ebebeb] bg-white px-6 py-5 md:hidden">
            <nav className="flex flex-col gap-3">
              <a
                href="#problems"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[#222222]"
              >
                Why SDSS
              </a>
              <a
                href="#teams"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[#222222]"
              >
                For teams
              </a>
              <a
                href="#developers"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-base font-medium text-[#222222]"
              >
                For developers
              </a>
              <div className="border-t border-[#ebebeb] pt-4">
                <Link
                  to={user ? workspacePath : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="sdss-btn-3d h-12 w-full text-sm no-underline"
                >
                  {user ? 'Open workspace' : 'Log in'}
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* Hero: Sunlit Split Composition */}
        <section className="mx-auto flex max-w-[1200px] items-center px-6 py-12 lg:min-h-[min(calc(100dvh-72px),720px)] lg:px-8 lg:py-14">
          <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="sdss-launch lg:col-span-5">
              <h1 className="text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] text-[#222222] sm:text-[44px] lg:text-[50px]">
                Keep every company document secure, organized, and easy to find
              </h1>

              <p className="mt-6 max-w-[46ch] text-base leading-relaxed text-[#595959] sm:text-[17px]">
                Submit contracts, supplier invoices, tenders, employee files, and site records into
                one protected library. Every file is screened for malware before storage, organized
                by department, and made easy to find for both your team and connected software.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={user ? workspacePath : '/login'}
                  className="sdss-btn-3d h-12 px-6 text-sm no-underline"
                >
                  <span>{user ? 'Open workspace' : 'Log in to library'}</span>
                  <ArrowRight size={16} weight="regular" aria-hidden="true" />
                </Link>
                <a
                  href="#teams"
                  className="sdss-btn-3d-secondary h-12 px-6 text-sm no-underline"
                >
                  See who it serves
                </a>
              </div>

              <p className="mt-8 border-t border-[#ebebeb] pt-5 text-sm text-[#6a6a6a]">
                Built for multi-department companies and the internal tools they connect every day.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="group overflow-hidden rounded-[24px] border border-[#ebebeb] bg-[#faf9f7]">
                <img
                  src="/images/hero-workspace.jpg"
                  alt="Sunlit architectural desk with neatly stacked white archival folders marked with a crimson tab beside a closed laptop"
                  className="aspect-[16/10] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Problems Solved: Alternating Editorial Photo & Story Pairs */}
        <section id="problems" className="border-t border-[#ebebeb] bg-[#faf9f7] py-20 lg:py-28">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-[28px] font-semibold leading-[1.16] tracking-[-0.025em] text-[#222222] sm:text-[36px]">
                Built to end scattered files and risky attachments
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#595959]">
                Growing companies lose hours hunting for the latest contract, worrying about
                unverified email attachments, or wondering who still has access to sensitive files.
              </p>
            </div>

            <div className="mt-16 space-y-20 lg:space-y-24">
              {/* Story Row 1 */}
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                <div className="lg:col-span-6">
                  <div className="group overflow-hidden rounded-[24px] border border-[#ebebeb] bg-white">
                    <img
                      src="/images/feature-scan.jpg"
                      alt="Top-down view of neatly organized archival paper folders and linen binders on a clean desk"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                    />
                  </div>
                </div>

                <div className="space-y-8 lg:col-span-6">
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#222222]">
                      Store each record once, link it everywhere
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#595959]">
                      Stop saving five copies of the same invoice across chat threads and shared
                      drives. Keep one verified record in the library and attach it to purchase
                      orders, client accounts, or project numbers across your business.
                    </p>
                  </div>

                  <div className="border-t border-[#e5e5e5] pt-8">
                    <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#222222]">
                      Block unsafe files before anyone opens them
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#595959]">
                      Every upload is held aside and checked automatically the moment it arrives.
                      Clean documents move straight into your library, while harmful files are
                      removed before staff can download them.
                    </p>
                  </div>
                </div>
              </div>

              {/* Story Row 2 */}
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                <div className="order-2 space-y-8 lg:order-1 lg:col-span-6">
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#222222]">
                      Search inside scanned receipts and paperwork
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#595959]">
                      Even photographed site sheets and scanned paper invoices become searchable in
                      seconds. Look up a supplier name, contract clause, or reference number
                      without opening file after file.
                    </p>
                  </div>

                  <div className="border-t border-[#e5e5e5] pt-8">
                    <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#222222]">
                      Access that follows your team automatically
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#595959]">
                      Permissions match each person’s department and role. When someone joins,
                      transfers to a new unit, or leaves the company, access adjusts right away and
                      every action stays recorded in the audit trail.
                    </p>
                  </div>
                </div>

                <div className="order-1 lg:order-2 lg:col-span-6">
                  <div className="group overflow-hidden rounded-[24px] border border-[#ebebeb] bg-white">
                    <img
                      src="/images/feature-ocr-search.jpg"
                      alt="Minimalist document tray holding structured forms next to a sleek tablet showing a search bar"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Intended Users: Company Departments Interactive Matrix */}
        <section id="teams" className="border-t border-[#ebebeb] bg-white py-20 lg:py-28">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-[28px] font-semibold leading-[1.16] tracking-[-0.025em] text-[#222222] sm:text-[36px]">
                Designed around how every department works
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#595959]">
                Every team sees only the document collections they need for their daily work, with
                clear boundaries between confidential HR files, contracts, invoices, and site logs.
              </p>
            </div>

            {/* Department Selector Strip */}
            <div
              role="tablist"
              aria-label="Company departments"
              className="mt-10 flex flex-wrap gap-2"
            >
              {DEPARTMENTS.map((dept) => {
                const isSelected = dept.id === activeDepartment.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedDeptId(dept.id)}
                    className={`h-11 rounded-full border px-5 text-sm font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#222222] bg-[#222222] text-white'
                        : 'border-[#dddddd] bg-white text-[#484848] hover:border-[#222222] hover:text-[#222222]'
                    }`}
                  >
                    {dept.name}
                  </button>
                );
              })}
            </div>

            {/* Active Department Detail Panel */}
            <div className="mt-8 grid grid-cols-1 gap-8 rounded-[24px] border border-[#ebebeb] bg-[#faf9f7] p-6 sm:p-8 lg:grid-cols-12 lg:p-10">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-[#6a6a6a]">{activeDepartment.name}</p>
                <h3 className="mt-2 text-2xl font-semibold leading-snug tracking-[-0.02em] text-[#222222]">
                  {activeDepartment.headline}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#595959]">
                  {activeDepartment.summary}
                </p>
              </div>

              <div className="space-y-3 lg:col-span-7">
                {activeDepartment.collections.map((item) => (
                  <div
                    key={item.name}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ebebeb] bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-[15px] font-semibold text-[#222222]">{item.name}</p>
                      <p className="mt-1 text-sm text-[#595959]">{item.detail}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center self-start rounded-full border px-3 py-1 text-xs font-medium sm:self-center ${accessBadgeStyle(
                        item.access
                      )}`}
                    >
                      {item.access}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Intended Users: External Developers & Partner Software */}
        <section id="developers" className="border-t border-[#ebebeb] bg-[#faf9f7] py-20 lg:py-28">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-5">
                <h2 className="text-[28px] font-semibold leading-[1.16] tracking-[-0.025em] text-[#222222] sm:text-[36px]">
                  Connect your accounting, HR, or project software
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#595959]">
                  External developers and internal software teams can integrate directly with the
                  company library without bypassing approvals or employee permissions.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-[#484848]">
                  <li className="flex items-start gap-2.5">
                    <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-[#222222]" aria-hidden="true" />
                    <span>Upload documents, retrieve searchable text, and link files to business records</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-[#222222]" aria-hidden="true" />
                    <span>Dedicated sandbox space to test integrations before touching live collections</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-[#222222]" aria-hidden="true" />
                    <span>Signed status updates sent only to the system that submitted the document</span>
                  </li>
                </ul>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to="/developers"
                    className="sdss-btn-3d-ink h-12 px-6 text-sm no-underline"
                  >
                    <span>Apply for developer access</span>
                    <ArrowRight size={16} weight="regular" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="sdss-btn-3d-secondary h-12 px-5 text-sm no-underline"
                  >
                    Developer sign in
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-[24px] border border-[#ebebeb] bg-white p-6 sm:p-8">
                  <ol className="divide-y divide-[#ebebeb]">
                    {DEVELOPER_STEPS.map((item) => (
                      <li
                        key={item.step}
                        className="flex items-start gap-4 py-5 first:pt-0 last:pb-0"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#dddddd] bg-[#faf9f7] text-xs font-semibold text-[#222222] tabular-nums">
                          {item.step}
                        </span>
                        <div>
                          <h3 className="text-[15px] font-semibold text-[#222222]">{item.title}</h3>
                          <p className="mt-1 text-sm leading-relaxed text-[#595959]">{item.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Closing Band */}
        <section className="border-t border-[#ebebeb] bg-white py-20">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-8">
            <div>
              <h2 className="text-[26px] font-semibold tracking-[-0.025em] text-[#222222] sm:text-[32px]">
                Ready to open your company library?
              </h2>
              <p className="mt-2 text-base text-[#595959]">
                Sign in with your company-issued account, or request integration access for your
                software.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={user ? workspacePath : '/login'}
                className="sdss-btn-3d h-12 px-6 text-sm no-underline"
              >
                {user ? 'Open workspace' : 'Log in'}
              </Link>
              <Link
                to="/developers"
                className="sdss-btn-3d-secondary h-12 px-5 text-sm no-underline"
              >
                Apply as a developer
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer (Zero Tech Stack Jargon) */}
      <footer className="border-t border-[#ebebeb] bg-[#faf9f7]">
        <div className="mx-auto max-w-[1200px] px-6 py-12 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Library</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#595959]">
                <li>
                  <a href="#problems" className="transition-colors hover:text-[#222222]">
                    Why SDSS
                  </a>
                </li>
                <li>
                  <a href="#teams" className="transition-colors hover:text-[#222222]">
                    Department access
                  </a>
                </li>
                <li>
                  <a href="#developers" className="transition-colors hover:text-[#222222]">
                    Connected software
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Employees</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#595959]">
                <li>
                  <Link to="/login" className="transition-colors hover:text-[#222222]">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="transition-colors hover:text-[#222222]">
                    Reset password
                  </Link>
                </li>
                <li>
                  <Link to="/set-password" className="transition-colors hover:text-[#222222]">
                    Complete account setup
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#222222]">Developers</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#595959]">
                <li>
                  <Link to="/developers" className="transition-colors hover:text-[#222222]">
                    Request integration access
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="transition-colors hover:text-[#222222]">
                    Developer portal sign in
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#e5e5e5] pt-6 text-xs text-[#6a6a6a]">
            <BrandLogo size="sm" subtitle="Secure Document Submission System" />
            <span>Central document library for teams and connected business software.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
