import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  FileText,
  House,
  List,
  ShieldCheck,
  ShieldWarning,
  SignOut,
  Users,
  X,
} from '@phosphor-icons/react';
import { canManagePeople, formatPosition } from '../api/auth';
import { useAuth } from '../auth/AuthContext';

interface AppShellProps {
  title: string;
  description: string;
  theme?: 'light' | 'dark';
  actions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  title,
  description,
  theme = 'light',
  actions,
  children,
}: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);

  const dark = theme === 'dark';
  const isAdmin = user?.role === 'ADMIN';

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  const navLinks = [
    { to: '/dashboard', label: 'Overview', icon: House, visible: true },
    { to: '/documents', label: 'Documents', icon: FileText, visible: true },
    { to: '/admin/users', label: 'People', icon: Users, visible: canManagePeople(user) },
    { to: '/admin/security', label: 'Quarantine Monitor', icon: ShieldWarning, visible: isAdmin },
  ].filter((item) => item.visible);

  return (
    <div
      className={`min-h-[100dvh] lg:flex ${
        dark ? 'bg-[#0b1220] text-slate-100' : 'bg-[#f8fafc] text-[#0f172a]'
      }`}
    >
      {/* Desktop Sidebar (240px) */}
      <aside
        className={`hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between border-r px-3.5 py-5 ${
          dark
            ? 'border-[#243247] bg-[#111c2e]'
            : 'border-[#e2e8f0] bg-white'
        }`}
      >
        <div>
          <Link
            to="/"
            className={`inline-flex items-center gap-2.5 px-2.5 py-1 no-underline ${
              dark ? 'text-white' : 'text-[#0f172a]'
            }`}
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg text-white ${
                dark ? 'bg-[#3b82f6]' : 'bg-[#0b1220]'
              }`}
            >
              <ShieldCheck size={17} weight="regular" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-sm font-semibold tracking-tight leading-none">SDSS</span>
              <span className={`block text-[11px] mt-0.5 ${dark ? 'text-slate-400' : 'text-[#64748b]'}`}>
                {dark ? 'Security Console' : 'Document Vault'}
              </span>
            </div>
          </Link>

          <nav aria-label="Workspace" className="mt-7 space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? dark
                          ? 'bg-[#3b82f6]/15 text-[#3b82f6]'
                          : 'bg-[#eff6ff] text-[#0d44e8]'
                        : dark
                        ? 'text-slate-300 hover:bg-[#1e293b] hover:text-white'
                        : 'text-[#64748b] hover:bg-[#f8fafc] hover:text-[#0f172a]'
                    }`
                  }
                >
                  <Icon size={18} weight="regular" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className={`border-t pt-4 px-2 ${dark ? 'border-[#243247]' : 'border-[#e2e8f0]'}`}>
          <p className={`truncate text-sm font-semibold ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
            {user?.name}
          </p>
          <p className={`truncate text-xs ${dark ? 'text-slate-400' : 'text-[#64748b]'}`}>
            {user?.email}
          </p>
          {user && (
            <p className={`mt-1 text-[11px] font-medium ${dark ? 'text-slate-400' : 'text-[#64748b]'}`}>
              {user.department || 'Unassigned'} - {formatPosition(user.position)}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className={`mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${
              dark
                ? 'border-[#334155] bg-[#1e293b] text-slate-200 hover:bg-slate-800'
                : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-[#f8fafc]'
            }`}
          >
            <SignOut size={15} weight="regular" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Mobile Header (64px) */}
        <header
          className={`flex h-16 items-center justify-between border-b px-4 lg:hidden ${
            dark ? 'border-[#243247] bg-[#111c2e]' : 'border-[#e2e8f0] bg-white'
          }`}
        >
          <Link to="/" className={`inline-flex items-center gap-2 no-underline ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
            <ShieldCheck size={20} weight="regular" className={dark ? 'text-[#3b82f6]' : 'text-[#0d44e8]'} />
            <span className="text-sm font-semibold">SDSS</span>
          </Link>
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${
              dark ? 'border-[#334155] text-slate-200' : 'border-[#e2e8f0] text-[#0f172a]'
            }`}
          >
            {navOpen ? <X size={18} /> : <List size={18} />}
          </button>
        </header>

        {navOpen && (
          <div
            className={`border-b px-4 py-4 lg:hidden ${
              dark ? 'border-[#243247] bg-[#111c2e]' : 'border-[#e2e8f0] bg-white'
            }`}
          >
            <nav className="space-y-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setNavOpen(false)}
                    className={({ isActive }) =>
                      `flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                        isActive
                          ? dark
                            ? 'bg-[#3b82f6]/15 text-[#3b82f6]'
                            : 'bg-[#eff6ff] text-[#0d44e8]'
                          : dark
                          ? 'text-slate-300'
                          : 'text-[#64748b]'
                      }`
                    }
                  >
                    <Icon size={18} weight="regular" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className={`mt-4 border-t pt-4 ${dark ? 'border-[#243247]' : 'border-[#e2e8f0]'}`}>
              <p className="text-sm font-medium">{user?.name}</p>
              <p className={`text-xs ${dark ? 'text-slate-400' : 'text-[#64748b]'}`}>{user?.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className={`mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border text-xs font-semibold ${
                  dark ? 'border-[#334155] text-slate-200' : 'border-[#e2e8f0] text-[#0f172a]'
                }`}
              >
                <SignOut size={15} weight="regular" />
                Sign out
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-8">
          <div
            className={`flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between ${
              dark ? 'border-[#243247]' : 'border-[#e2e8f0]'
            }`}
          >
            <div>
              <h1 className={`text-2xl font-semibold tracking-tight ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
                {title}
              </h1>
              <p className={`mt-1 text-sm ${dark ? 'text-slate-400' : 'text-[#64748b]'}`}>{description}</p>
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>

          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
