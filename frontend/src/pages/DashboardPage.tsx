import { Link } from 'react-router-dom';
import { canManagePeople, formatPosition } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <AppShell
      title="Account overview"
      description="Your active SDSS session, department placement, and position."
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
              <dt className="text-xs text-[#6a6a6a]">Work email</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6a6a6a]">Department</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">
                {user?.department || 'Not assigned'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6a6a6a]">Position and status</dt>
              <dd className="mt-1 text-sm font-medium text-[#222222]">
                {user ? `${formatPosition(user.position)} (${user.status})` : '-'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[14px] border border-[#ebebeb] bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#222222]">Library modules</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3f3f3f]">
            People onboarding, department placement, and secure sessions are active. Collection
            grants, external system onboarding, SeaweedFS intake, and search arrive in the next
            sprints.
          </p>
          {canManagePeople(user) && (
            <div className="mt-5">
              <Link
                to="/admin/users"
                className="inline-flex h-11 items-center justify-center rounded-lg bg-[#e00b41] px-4 text-sm font-medium text-white hover:bg-[#c10938] transition-colors"
              >
                Manage people
              </Link>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
