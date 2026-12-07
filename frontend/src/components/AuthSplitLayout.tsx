import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { BrandLogo } from './BrandLogo';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  panelTitle?: string;
  panelSummary?: string;
  imageSrc?: string;
  imageAlt?: string;
}

export function AuthSplitLayout({
  title,
  subtitle,
  children,
  panelTitle = 'One shared library for every department',
  panelSummary = 'Every document is checked before anyone can open it, indexed so teams can search inside scanned pages, and restricted to the right people.',
  imageSrc = '/images/auth-panel.jpg',
  imageAlt = 'Sunlit architectural workspace with wooden shelving and neatly stacked archival folders',
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-[100dvh] bg-white text-[#222222] lg:grid lg:grid-cols-12">
      {/* Left Editorial Photo Frame: full-height inset card with crisp border */}
      <aside className="hidden bg-[#faf9f7] p-4 lg:sticky lg:top-0 lg:col-span-6 lg:flex lg:h-[100dvh] xl:p-6">
        <div className="relative h-full w-full overflow-hidden rounded-[28px] border border-[#e5e2dc] bg-[#f2efe9] shadow-[0_14px_38px_-18px_rgba(15,23,42,0.16)]">
          <img
            src={imageSrc}
            alt={imageAlt}
            className="h-full w-full object-cover object-center"
          />

          {/* Subtle bottom scrim so white caption stays legible over sunlit photography */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#161616]/80 via-[#161616]/35 to-transparent"
            aria-hidden="true"
          />

          {/* Crisp inner border ring to finish the frame edge cleanly */}
          <div
            className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-inset ring-black/10"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 bottom-0 z-10 p-8 xl:p-10">
            <h2 className="max-w-[26ch] text-2xl font-semibold leading-snug tracking-[-0.02em] text-white">
              {panelTitle}
            </h2>
            <p className="mt-2.5 max-w-[46ch] text-sm leading-relaxed text-white/85">
              {panelSummary}
            </p>
          </div>
        </div>
      </aside>

      {/* Right Form Column */}
      <div className="flex min-h-[100dvh] flex-col justify-between bg-white px-6 py-7 sm:px-10 lg:col-span-6 lg:px-14 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center rounded-lg no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222]"
          >
            <BrandLogo size="sm" subtitle="Document Library" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#595959] transition-colors hover:text-[#222222]"
          >
            <ArrowLeft size={15} weight="regular" aria-hidden="true" />
            <span>Home</span>
          </Link>
        </header>

        <main className="sdss-launch mx-auto w-full max-w-[400px] py-10">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#222222]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#595959]">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </main>

        <footer className="text-xs text-[#6a6a6a]">
          SDSS - Secure Document Submission System
        </footer>
      </div>
    </div>
  );
}
