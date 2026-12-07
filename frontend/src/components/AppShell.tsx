import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ClipboardText,
  FileText,
  Heartbeat,
  House,
  Key,
  List,
  PlugsConnected,
  ShieldWarning,
  SignOut,
  Users,
  X,
} from '@phosphor-icons/react';
import { canManageAccess, canManagePeople, formatPosition } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { BrandLogo } from './BrandLogo';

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
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);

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
    { to: '/admin/audit', label: 'Audit Logs', icon: ClipboardText, visible: isAdmin },
    { to: '/admin/health', label: 'Health & Retries', icon: Heartbeat, visible: isAdmin },
  ].filter((item) => item.visible);

  const initials = getInitials(user?.name);

  function renderNavGroup(
    heading: string,
    items: typeof workspaceLinks,
    onNavigate?: () => void
  ) {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="px-3 text-xs font-medium text-[#6a6a6a]">{heading}</p>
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
                      ? 'bg-[#f4f3f0] text-[#222222] font-semibold'
                      : 'text-[#484848] hover:bg-[#faf9f7] hover:text-[#222222]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-[#111827]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      size={16}
                      weight={isActive ? 'fill' : 'regular'}
                      className={isActive ? 'text-[#222222]' : 'text-[#6a6a6a] group-hover:text-[#222222]'}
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
    <div className="min-h-[100dvh] bg-[#faf9f7] text-[#222222] lg:flex lg:h-[100dvh] lg:overflow-hidden">
      {/* Desktop Fixed Light Sidebar */}
      <aside className="hidden lg:flex lg:h-[100dvh] lg:w-[252px] lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto border-r border-[#ebebeb] bg-white px-4 py-4">
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            <Link to="/" className="inline-flex items-center no-underline">
              <BrandLogo
                subtitle={isAdmin || canManagePeople(user) ? 'Control Console' : 'Document Library'}
              />
            </Link>

            <Link
              to="/"
              title="Back to home page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#ebebeb] bg-white text-[#6a6a6a] transition-colors hover:border-[#cccccc] hover:text-[#222222]"
            >
              <ArrowUpRight size={14} weight="regular" aria-hidden="true" />
            </Link>
          </div>

          <nav aria-label="Workspace" className="mt-6 space-y-5">
            {renderNavGroup('Workspace', workspaceLinks)}
            {renderNavGroup('Administration', adminLinks)}
          </nav>
        </div>

        <div className="mt-4 border-t border-[#ebebeb] pt-4">
          <div className="rounded-xl border border-[#ebebeb] bg-[#faf9f7] p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#222222] text-[11px] font-semibold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#222222]">{user?.name}</p>
                <p className="truncate text-[11px] text-[#6a6a6a]">{user?.email}</p>
              </div>
            </div>

            {user && (
              <p className="mt-2 truncate rounded-md border border-[#ebebeb] bg-white px-2 py-1 text-[11px] font-medium text-[#484848]">
                {user.department || 'Unassigned'} - {formatPosition(user.position)}
              </p>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="sdss-btn-3d-secondary mt-2.5 h-8 w-full text-xs"
            >
              <SignOut size={13} weight="regular" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:h-[100dvh] lg:overflow-y-auto">
        {/* Mobile Header */}
        <header className="flex h-16 items-center justify-between border-b border-[#ebebeb] bg-white px-4 lg:hidden">
          <Link to="/" className="inline-flex items-center no-underline">
            <BrandLogo size="sm" subtitle="" />
          </Link>
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            aria-expanded={navOpen}
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#dddddd] bg-white text-[#222222]"
          >
            {navOpen ? <X size={18} /> : <List size={18} />}
          </button>
        </header>

        {navOpen && (
          <div className="border-b border-[#ebebeb] bg-white px-4 py-5 lg:hidden">
            <nav className="space-y-5">
              {renderNavGroup('Workspace', workspaceLinks, () => setNavOpen(false))}
              {renderNavGroup('Administration', adminLinks, () => setNavOpen(false))}
            </nav>
            <div className="mt-5 border-t border-[#ebebeb] pt-4">
              <p className="text-sm font-semibold text-[#222222]">{user?.name}</p>
              <p className="text-xs text-[#6a6a6a]">{user?.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="sdss-btn-3d-secondary mt-3 h-10 w-full text-xs"
              >
                <SignOut size={15} weight="regular" />
                Sign out
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-7 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-4 border-b border-[#ebebeb] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              {eyebrow && (
                <p className="mb-1 text-xs font-medium text-[#6a6a6a]">{eyebrow}</p>
              )}
              <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-[#222222] sm:text-[28px]">
                {title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#595959]">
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
