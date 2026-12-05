import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  FileText,
  House,
  Key,
  List,
  Moon,
  PlugsConnected,
  ShieldCheck,
  ShieldWarning,
  SignOut,
  Sun,
  Users,
  X,
} from '@phosphor-icons/react';
import { canManageAccess, canManagePeople, formatPosition } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { ShellBackdropArtwork } from './AdminVisuals';

interface AppShellProps {
  title: string;
  description: string;
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
}

function getInitials(name?: string | null): string {
  if (!name) return 'SD';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function AppShell({
  title,
  description,
  eyebrow,
  actions,
  children,
}: AppShellProps) {
  const { user, logout } = useAuth();
  const { theme, isDark, setTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);

  const dark = isDark;
  const isAdmin = user?.role === 'ADMIN';

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  const workspaceLinks = [
    { to: '/dashboard', label: 'Overview', icon: House, visible: true },
    { to: '/documents', label: 'Documents', icon: FileText, visible: true },
  ].filter((item) => item.visible);

  const adminLinks = [
    { to: '/admin/users', label: 'People Directory', icon: Users, visible: canManagePeople(user) },
    { to: '/access', label: 'Access & Grants', icon: Key, visible: canManageAccess(user) },
    { to: '/systems', label: 'Systems & API Keys', icon: PlugsConnected, visible: canManageAccess(user) },
    { to: '/admin/security', label: 'Quarantine Monitor', icon: ShieldWarning, visible: isAdmin },
  ].filter((item) => item.visible);

  const initials = getInitials(user?.name);

  function renderNavGroup(
    heading: string,
    items: typeof workspaceLinks,
    onNavigate?: () => void
  ) {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <p
          className={`px-3 text-[11px] font-bold tracking-[0.08em] uppercase ${
            dark ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          {heading}
        </p>
        <div className="space-y-0.5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group relative flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-semibold transition-all duration-150 ${
                    isActive
                      ? dark
                        ? 'border border-blue-500/35 bg-gradient-to-r from-[#2563eb]/25 via-[#4f46e5]/15 to-transparent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'border border-blue-200 bg-gradient-to-r from-blue-50 via-indigo-50/60 to-transparent text-[#0f172a] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                      : dark
                      ? 'border border-transparent text-slate-300 hover:border-slate-800 hover:bg-slate-900/70 hover:text-white'
                      : 'border border-transparent text-slate-600 hover:border-slate-200/80 hover:bg-slate-100/75 hover:text-[#0f172a]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-gradient-to-b from-[#3b82f6] to-[#ec4899]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isActive
                          ? 'bg-gradient-to-b from-[#3b82f6] to-[#2563eb] text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.5)]'
                          : dark
                          ? 'bg-slate-800/85 text-slate-400 group-hover:bg-slate-800 group-hover:text-white'
                          : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200/75 group-hover:text-[#0f172a]'
                      }`}
                    >
                      <Icon size={14} weight={isActive ? 'bold' : 'regular'} aria-hidden="true" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative min-h-[100dvh] lg:flex lg:h-[100dvh] lg:overflow-hidden transition-colors duration-200 ${
        dark ? 'bg-[#090d16] text-slate-100' : 'bg-[#f8fafc] text-[#0f172a]'
      }`}
    >
      <ShellBackdropArtwork />

      {/* Desktop Fixed Sidebar (never scrolls; fits cleanly inside viewport) */}
      <aside
        className={`relative z-20 hidden lg:flex lg:h-[100dvh] lg:w-[256px] lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-hidden border-r px-3.5 py-3.5 backdrop-blur-xl transition-colors duration-200 ${
          dark
            ? 'border-slate-800/90 bg-[#0c1220]/90'
            : 'border-slate-200/90 bg-white/88'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            <Link
              to="/"
              className={`group inline-flex items-center gap-2.5 no-underline ${
                dark ? 'text-white' : 'text-[#0f172a]'
              }`}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-400/35 bg-gradient-to-b from-[#3b82f6] via-[#2563eb] to-[#1d4ed8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_-4px_rgba(37,99,235,0.55)] transition-transform duration-150 group-hover:-translate-y-0.5">
                <ShieldCheck size={18} weight="bold" aria-hidden="true" />
              </span>
              <div>
                <span className="block text-sm font-extrabold tracking-tight leading-none">
                  SDSS
                </span>
                <span
                  className={`mt-1 flex items-center gap-1.5 text-[11px] font-semibold ${
                    dark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#ec4899]" />
                  {isAdmin || canManagePeople(user) ? 'Control Console' : 'Document Vault'}
                </span>
              </div>
            </Link>

            <Link
              to="/"
              title="Back to public landing page"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition-colors ${
                dark
                  ? 'border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:text-[#0f172a]'
              }`}
            >
              <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
            </Link>
          </div>

          <nav aria-label="Workspace" className="mt-4 space-y-3.5">
            {renderNavGroup('Workspace', workspaceLinks)}
            {renderNavGroup('Administration', adminLinks)}
          </nav>
        </div>

        <div className="mt-3 space-y-2">
          {/* Segmented Light / Dark Mode Switch */}
          <div
            role="group"
            aria-label="Interface theme"
            className={`grid grid-cols-2 gap-1 rounded-xl border p-1 ${
              dark
                ? 'border-slate-800/90 bg-[#090d16]/80'
                : 'border-slate-200 bg-slate-100/90'
            }`}
          >
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'bg-gradient-to-b from-[#1e293b] to-[#0f172a] text-white shadow-xs ring-1 ring-slate-700'
                  : 'text-slate-500 hover:text-[#0f172a]'
              }`}
            >
              <Moon size={13} weight={theme === 'dark' ? 'bold' : 'regular'} aria-hidden="true" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-[#0f172a] shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sun size={13} weight={theme === 'light' ? 'bold' : 'regular'} aria-hidden="true" />
              Light
            </button>
          </div>

          {/* Profile Bezel Card */}
          <div
            className={`rounded-2xl border p-2.5 ${
              dark
                ? 'border-slate-800/90 bg-gradient-to-b from-[#131d31]/95 to-[#0b111e]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                : 'border-slate-200/90 bg-gradient-to-b from-white to-slate-50/90 shadow-[inset_0_1px_0_#ffffff,0_8px_20px_-10px_rgba(15,23,42,0.12)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3b82f6] via-[#6366f1] to-[#ec4899] text-[11px] font-extrabold text-white shadow-sm">
                {initials}
              </div>
              <div className="min-w-0">
                <p className={`truncate text-xs font-bold ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
                  {user?.name}
                </p>
                <p className={`truncate text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {user?.email}
                </p>
              </div>
            </div>

            {user && (
              <div
                className={`mt-2 truncate rounded-lg px-2 py-1 text-[11px] font-medium ${
                  dark
                    ? 'border border-slate-800 bg-[#090d16]/75 text-slate-300'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {user.department || 'Unassigned'} - {formatPosition(user.position)}
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className={
                dark
                  ? 'sdss-btn-3d-ink mt-2 h-8 w-full text-xs'
                  : 'sdss-btn-3d-secondary mt-2 h-8 w-full text-xs'
              }
            >
              <SignOut size={13} weight="bold" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col lg:h-[100dvh] lg:overflow-y-auto">
        {/* Mobile Header */}
        <header
          className={`flex h-16 items-center justify-between border-b px-4 backdrop-blur-md lg:hidden ${
            dark
              ? 'border-slate-800/90 bg-[#0c1220]/90'
              : 'border-slate-200/90 bg-white/90'
          }`}
        >
          <Link
            to="/"
            className={`inline-flex items-center gap-2 no-underline ${
              dark ? 'text-white' : 'text-[#0f172a]'
            }`}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white">
              <ShieldCheck size={17} weight="bold" />
            </span>
            <span className="text-sm font-extrabold tracking-tight">SDSS</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                dark
                  ? 'border-slate-700 bg-slate-900 text-slate-200'
                  : 'border-slate-200 bg-white text-[#0f172a]'
              }`}
            >
              {dark ? <Sun size={17} weight="bold" /> : <Moon size={17} weight="bold" />}
            </button>
            <button
              type="button"
              onClick={() => setNavOpen((v) => !v)}
              aria-label={navOpen ? 'Close menu' : 'Open menu'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                dark
                  ? 'border-slate-700 bg-slate-900 text-slate-200'
                  : 'border-slate-200 bg-white text-[#0f172a]'
              }`}
            >
              {navOpen ? <X size={18} /> : <List size={18} />}
            </button>
          </div>
        </header>

        {navOpen && (
          <div
            className={`border-b px-4 py-5 backdrop-blur-xl lg:hidden ${
              dark ? 'border-slate-800 bg-[#0c1220]/95' : 'border-slate-200 bg-white/95'
            }`}
          >
            <nav className="space-y-5">
              {renderNavGroup('Workspace', workspaceLinks, () => setNavOpen(false))}
              {renderNavGroup('Administration', adminLinks, () => setNavOpen(false))}
            </nav>
            <div className={`mt-5 border-t pt-4 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
              <p className={`text-sm font-bold ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
                {user?.name}
              </p>
              <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                {user?.email}
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className={
                  dark
                    ? 'sdss-btn-3d-ink mt-3 h-10 w-full text-xs'
                    : 'sdss-btn-3d-secondary mt-3 h-10 w-full text-xs'
                }
              >
                <SignOut size={15} weight="bold" />
                Sign out
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-8 lg:px-10">
          <div
            className={`sdss-launch flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between ${
              dark ? 'border-slate-800/85' : 'border-slate-200/90'
            }`}
          >
            <div>
              {eyebrow && (
                <div className="mb-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${
                      dark
                        ? 'border-blue-500/35 bg-blue-500/12 text-[#93c5fd]'
                        : 'border-blue-200 bg-blue-50 text-[#1d4ed8]'
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {eyebrow}
                  </span>
                </div>
              )}
              <h1
                className={`text-[26px] font-extrabold tracking-[-0.025em] sm:text-[30px] ${
                  dark ? 'text-white' : 'text-[#0f172a]'
                }`}
              >
                {title}
              </h1>
              <p
                className={`mt-1.5 max-w-2xl text-sm leading-relaxed ${
                  dark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {description}
              </p>
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>

          <div className="mt-7">{children}</div>
        </main>
      </div>
    </div>
  );
}
