import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  House,
  List,
  ShieldCheck,
  SignOut,
  Users,
  X,
} from '@phosphor-icons/react';
import { canManagePeople, formatPosition } from '../api/auth';
import { useAuth } from '../auth/AuthContext';

interface AppShellProps {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AppShell({ title, description, actions, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  const navLinks = [
    { to: '/dashboard', label: 'Overview', icon: House, peopleManagerOnly: false },
    { to: '/admin/users', label: 'People', icon: Users, peopleManagerOnly: true },
  ].filter((item) => !item.peopleManagerOnly || canManagePeople(user));

  return (
    <div className="min-h-[100dvh] bg-[#f7f7f7] text-[#222222] lg:flex">
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[#ebebeb] bg-white px-4 py-6">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 px-3 py-1 text-[#222222] no-underline"
          >
            <ShieldCheck size={22} weight="regular" className="text-[#e00b41]" aria-hidden="true" />
            <span className="text-base font-semibold tracking-tight">SDSS</span>
          </Link>

          <nav aria-label="Workspace" className="mt-8 space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#f2f2f2] text-[#222222]'
                        : 'text-[#6a6a6a] hover:bg-[#f7f7f7] hover:text-[#222222]'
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

        <div className="border-t border-[#ebebeb] pt-4 px-2">
          <p className="truncate text-sm font-medium text-[#222222]">{user?.name}</p>
          <p className="truncate text-xs text-[#6a6a6a]">{user?.email}</p>
          {user && (
            <p className="mt-1 text-xs font-medium text-[#6a6a6a]">
              {user.department || 'Unassigned'} | {formatPosition(user.position)}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#dddddd] bg-white px-3 text-sm font-medium text-[#222222] hover:bg-[#f7f7f7] transition-colors"
          >
            <SignOut size={16} weight="regular" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#ebebeb] bg-white px-4 lg:hidden">
          <Link to="/" className="inline-flex items-center gap-2 text-[#222222] no-underline">
            <ShieldCheck size={22} weight="regular" className="text-[#e00b41]" aria-hidden="true" />
            <span className="text-base font-semibold">SDSS</span>
          </Link>
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dddddd]"
          >
            {navOpen ? <X size={18} /> : <List size={18} />}
          </button>
        </header>

        {navOpen && (
          <div className="border-b border-[#ebebeb] bg-white px-4 py-4 lg:hidden">
            <nav className="space-y-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setNavOpen(false)}
                    className={({ isActive }) =>
                      `flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                        isActive ? 'bg-[#f2f2f2] text-[#222222]' : 'text-[#6a6a6a]'
                      }`
                    }
                  >
                    <Icon size={18} weight="regular" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="mt-4 border-t border-[#ebebeb] pt-4">
              <p className="text-sm font-medium text-[#222222]">{user?.name}</p>
              <p className="text-xs text-[#6a6a6a]">{user?.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#dddddd] text-sm font-medium text-[#222222]"
              >
                <SignOut size={16} weight="regular" />
                Sign out
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8">
          <div className="flex flex-col gap-4 border-b border-[#ebebeb] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#222222]">{title}</h1>
              <p className="mt-1 text-sm text-[#6a6a6a]">{description}</p>
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>

          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
