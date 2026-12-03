import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthContext';

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <AppShell
      title="Account overview"
      description="Your active SDSS session and role permissions."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[14px] border border-[#ebebeb] bg-white p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#222222]">Profile details</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#6a6a6a]">Full name</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">{user?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6a6a6a]">Email</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6a6a6a]">Department</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">
                {user?.department || 'Not specified'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6a6a6a]">Role and status</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">
                {user?.role} ({user?.status})
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[14px] border border-[#ebebeb] bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#222222]">Workspace readiness</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f3f]">
            Authentication and role-based access control are active. Document upload, ClamAV
            quarantine scanning, and text search will appear here in the next sprint.
          </p>
          {user?.role === 'ADMIN' && (
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/admin/access-requests"
                className="inline-flex h-11 items-center justify-center rounded-lg bg-[#e00b41] px-4 text-sm font-medium text-white hover:bg-[#c10938] transition-colors"
              >
                Review access requests
              </Link>
              <Link
                to="/admin/users"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-[#222222] bg-white px-4 text-sm font-medium text-[#222222] hover:bg-[#f7f7f7] transition-colors"
              >
                Manage users
              </Link>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
