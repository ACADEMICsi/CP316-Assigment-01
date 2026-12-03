import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from '@phosphor-icons/react';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  panelTitle?: string;
  panelSummary?: string;
}

export function AuthSplitLayout({
  title,
  subtitle,
  children,
  panelTitle = 'Controlled document intake for your organisation',
  panelSummary = 'Every submission is quarantined, scanned for malware with ClamAV, indexed with Apache Tika and Tesseract OCR, and recorded in the audit log.',
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-[100dvh] bg-white lg:grid lg:grid-cols-2">
      <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-16">
        <header className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[#222222] no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222] rounded-md"
          >
            <ShieldCheck size={24} weight="regular" className="text-[#e00b41]" aria-hidden="true" />
            <span className="text-base font-semibold tracking-tight">SDSS</span>
          </Link>
          <Link
            to="/"
            className="text-sm font-medium text-[#6a6a6a] hover:text-[#222222] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#222222] rounded"
          >
            Back to overview
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[420px] py-12">
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#222222]">
            {title}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-[#6a6a6a]">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </main>

        <footer className="text-xs text-[#6a6a6a]">
          Secure Document Submission System
        </footer>
      </div>

      <aside className="relative hidden lg:flex flex-col justify-end overflow-hidden bg-[#f7f7f7] p-12 border-l border-[#ebebeb]">
        <img
          src="/images/auth-panel.jpg"
          alt="Bright architectural workspace with neatly stacked archival document folders"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#222222]/80 via-[#222222]/20 to-transparent"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-md rounded-[14px] bg-white/95 p-6 text-[#222222] sdss-card-shadow">
          <h2 className="text-lg font-semibold leading-snug">{panelTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f3f]">{panelSummary}</p>
        </div>
      </aside>
    </div>
  );
}
