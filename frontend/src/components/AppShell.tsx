import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ClipboardText,
  FileText,
  Heartbeat,
  House,
  Key,
  List,
  Moon,
  PlugsConnected,
  ShieldWarning,
  SignOut,
  Sun,
  Users,
  X,
} from '@phosphor-icons/react';
import { canManageAccess, canManagePeople, formatPosition } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { BrandLogo } from './BrandLogo';
import { NotificationCenter } from './NotificationCenter';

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
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN';
  const isOnDashboard = location.pathname === '/dashboard';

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
    { to: '/admin/audit', label: 'Audit Logs', icon: ClipboardText, visible: isAdmin },
    { to: '/admin/health', label: 'Health & Retries', icon: Heartbeat, visible: isAdmin },
  ].filter((item) => item.visible);

  const initials = getInitials(user?.name);

  const signOutBtnClass = isDark
    ? 'mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#333333] bg-[#1c1c1c] text-xs font-medium text-[#e4e4e7] transition-colors hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-400 cursor-pointer'
    : 'mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#dddddd] bg-white text-xs font-medium text-[#222222] transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 cursor-pointer';

  function renderNavGroup(
    heading: string,
    items: typeof workspaceLinks,
    onNavigate?: () => void
  ) {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className={`px-3 text-xs font-medium ${isDark ? 'text-[#8e8e93]' : 'text-[#6a6a6a]'}`}>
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
                  `group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-150 ${
                    isActive
                      ? isDark
                        ? 'bg-[#222222] font-semibold text-white'
                        : 'bg-[#f4f3f0] font-semibold text-[#222222]'
                      : isDark
                        ? 'text-[#b5b5bd] hover:bg-[#1c1c1c] hover:text-white'
                        : 'text-[#484848] hover:bg-[#faf9f7] hover:text-[#222222]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-r ${
                          isDark ? 'bg-white' : 'bg-[#111827]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      size={16}
                      weight={isActive ? 'fill' : 'regular'}
                      className={
                        isActive
                          ? isDark
                            ? 'text-white'
                            : 'text-[#222222]'
                          : isDark
                            ? 'text-[#8e8e93] group-hover:text-white'
                            : 'text-[#6a6a6a] group-hover:text-[#222222]'
                      }
                      aria-hidden="true"
                    />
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
      data-theme={theme}
      className={`sdss-workspace min-h-[100dvh] transition-colors duration-150 lg:flex lg:h-[100dvh] lg:overflow-hidden ${
        isDark ? 'bg-[#0a0a0a] text-[#fafafa]' : 'bg-[#faf9f7] text-[#222222]'
      }`}
    >
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:flex lg:h-[100dvh] lg:w-[252px] lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto border-r px-4 py-4 transition-colors duration-150 ${
          isDark ? 'border-[#262626] bg-[#141414]' : 'border-[#ebebeb] bg-white'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            <Link
              to={isOnDashboard ? '/' : '/dashboard'}
              className="inline-flex items-center no-underline"
            >
              <BrandLogo
                dark={isDark}
                subtitle={isAdmin || canManagePeople(user) ? 'Control Console' : 'Document Library'}
              />
            </Link>

            {isOnDashboard && (
              <Link
                to="/"
                title="Back to home page"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                  isDark
                    ? 'border-[#2e2e2e] bg-[#1c1c1c] text-[#a1a1aa] hover:border-[#52525b] hover:text-white'
                    : 'border-[#ebebeb] bg-white text-[#6a6a6a] hover:border-[#cccccc] hover:text-[#222222]'
                }`}
              >
                <ArrowUpRight size={14} weight="regular" aria-hidden="true" />
              </Link>
            )}
          </div>

          <nav aria-label="Workspace" className="mt-5 space-y-4">
            {renderNavGroup('Workspace', workspaceLinks)}
            {renderNavGroup('Administration', adminLinks)}
          </nav>
        </div>

        <div className={`mt-4 space-y-2.5 border-t pt-3.5 ${isDark ? 'border-[#262626]' : 'border-[#ebebeb]'}`}>
          {/* Monochrome Light / Dark Workspace Toggle */}
          <div
            role="group"
            aria-label="Workspace appearance"
            className={`grid grid-cols-2 gap-1 rounded-lg border p-0.5 ${
              isDark ? 'border-[#2a2a2a] bg-[#0a0a0a]' : 'border-[#ebebeb] bg-[#f4f3f0]'
            }`}
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-[#222222] shadow-xs'
                  : 'text-[#8e8e93] hover:text-white'
              }`}
            >
              <Sun size={13} aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#262626] text-white'
                  : 'text-[#6a6a6a] hover:text-[#222222]'
              }`}
            >
              <Moon size={13} aria-hidden="true" />
              Dark
            </button>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              isDark ? 'border-[#262626] bg-[#0e0e0e]' : 'border-[#ebebeb] bg-[#faf9f7]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  isDark ? 'bg-white text-[#0a0a0a]' : 'bg-[#222222] text-white'
                }`}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <p className={`truncate text-xs font-semibold ${isDark ? 'text-white' : 'text-[#222222]'}`}>
                  {user?.name}
                </p>
                <p className={`truncate text-[11px] ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
                  {user?.email}
                </p>
              </div>
            </div>

            {user && (
              <p
                className={`mt-2 truncate rounded-md border px-2 py-1 text-[11px] font-medium ${
                  isDark
                    ? 'border-[#2a2a2a] bg-[#171717] text-[#d4d4d8]'
                    : 'border-[#ebebeb] bg-white text-[#484848]'
                }`}
              >
                {user.department || 'Unassigned'} - {formatPosition(user.position, user.departmentCode)}
              </p>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className={signOutBtnClass}
            >
              <SignOut size={13} weight="regular" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:h-[100dvh] lg:overflow-y-auto">
        {/* Mobile Header */}
        <header
          className={`flex h-16 items-center justify-between border-b px-4 lg:hidden ${
            isDark ? 'border-[#262626] bg-[#141414]' : 'border-[#ebebeb] bg-white'
          }`}
        >
          <Link
            to={isOnDashboard ? '/' : '/dashboard'}
            className="inline-flex items-center no-underline"
          >
            <BrandLogo dark={isDark} size="sm" subtitle="" />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                isDark
                  ? 'border-[#333333] bg-[#1c1c1c] text-[#e4e4e7]'
                  : 'border-[#dddddd] bg-white text-[#222222]'
              }`}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              onClick={() => setNavOpen((v) => !v)}
              aria-expanded={navOpen}
              aria-label={navOpen ? 'Close menu' : 'Open menu'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                isDark
                  ? 'border-[#333333] bg-[#1c1c1c] text-[#e4e4e7]'
                  : 'border-[#dddddd] bg-white text-[#222222]'
              }`}
            >
              {navOpen ? <X size={18} /> : <List size={18} />}
            </button>
          </div>
        </header>

        {navOpen && (
          <div
            className={`border-b px-4 py-5 lg:hidden ${
              isDark ? 'border-[#262626] bg-[#141414]' : 'border-[#ebebeb] bg-white'
            }`}
          >
            <nav className="space-y-5">
              {renderNavGroup('Workspace', workspaceLinks, () => setNavOpen(false))}
              {renderNavGroup('Administration', adminLinks, () => setNavOpen(false))}
            </nav>
            <div className={`mt-5 border-t pt-4 ${isDark ? 'border-[#262626]' : 'border-[#ebebeb]'}`}>
              <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-[#222222]'}`}>
                {user?.name}
              </p>
              <p className={`text-xs ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
                {user?.email}
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className={`${signOutBtnClass} h-10`}
              >
                <SignOut size={15} weight="regular" />
                Sign out
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-7 sm:px-8 lg:px-10">
          <div
            className={`flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between ${
              isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
            }`}
          >
            <div>
              {eyebrow && (
                <p className={`mb-1 text-xs font-medium ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
                  {eyebrow}
                </p>
              )}
              <h1
                className={`text-[26px] font-semibold tracking-[-0.02em] sm:text-[28px] ${
                  isDark ? 'text-white' : 'text-[#222222]'
                }`}
              >
                {title}
              </h1>
              <p
                className={`mt-1.5 max-w-2xl text-sm leading-relaxed ${
                  isDark ? 'text-[#a1a1aa]' : 'text-[#595959]'
                }`}
              >
                {description}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {actions}
              <NotificationCenter />
            </div>
          </div>

          <div className="mt-7">{children}</div>
        </main>
      </div>
    </div>
  );
}
