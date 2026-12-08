import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  CheckCircle,
  EnvelopeSimple,
  MagnifyingGlass,
  Plus,
  Prohibit,
  Users,
  X,
} from '@phosphor-icons/react';
import {
  createResetLink,
  inviteUser,
  listDepartments,
  listUsers,
  updateUser,
  type ActionLinkResponse,
  type DepartmentSummary,
} from '../api/admin';
import {
  formatPosition,
  type UserPosition,
  type UserStatus,
  type UserSummary,
} from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ActionLinkModal } from '../components/ActionLinkModal';
import { AccountLifecycleDonut, DepartmentHeadcountChart } from '../components/AdminVisuals';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

const STATUS_BADGE_DARK: Record<UserStatus, string> = {
  INVITED: 'border-[#3f3f46] bg-[#222222] text-[#e4e4e7]',
  ACTIVE: 'border-emerald-500/35 bg-emerald-500/15 text-[#4ade80]',
  DISABLED: 'border-[#333333] bg-[#1c1c1c] text-[#a1a1aa]',
  PENDING: 'border-amber-500/35 bg-amber-500/15 text-[#fbbf24]',
  REJECTED: 'border-red-500/35 bg-red-500/15 text-[#f87171]',
};

const STATUS_BADGE_LIGHT: Record<UserStatus, string> = {
  INVITED: 'border-blue-200 bg-blue-50 text-[#1d4ed8]',
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-[#15803d]',
  DISABLED: 'border-slate-300 bg-slate-100 text-slate-600',
  PENDING: 'border-amber-200 bg-amber-50 text-[#b45309]',
  REJECTED: 'border-red-200 bg-red-50 text-[#dc2626]',
};

function getAllowedPositions(
  deptCode: string,
  canAssignAdmin: boolean
): Array<{ value: UserPosition; label: string }> {
  const code = (deptCode || '').trim().toUpperCase();
  if (code === 'ADMINISTRATION') {
    return canAssignAdmin ? [{ value: 'SYSTEM_ADMIN', label: 'System Administrator' }] : [];
  }
  if (code === 'EXECUTIVES') {
    return [{ value: 'HEAD', label: 'Executive' }];
  }
  return [
    { value: 'OFFICER', label: 'Officer' },
    { value: 'HEAD', label: 'Department Head' },
  ];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { isDark } = useTheme();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<{
    title: string;
    data: ActionLinkResponse;
  } | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDeptCode, setInviteDeptCode] = useState('SALES_PROCUREMENT');
  const [invitePosition, setInvitePosition] = useState<UserPosition>('OFFICER');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [editDeptCode, setEditDeptCode] = useState('');
  const [editPosition, setEditPosition] = useState<UserPosition>('OFFICER');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userList, deptList] = await Promise.all([listUsers(), listDepartments()]);
      setUsers(userList);
      setDepartments(deptList);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load people directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (deptFilter) {
        const userDept = u.departmentCode || 'UNASSIGNED';
        if (userDept !== deptFilter) return false;
      }
      if (statusFilter && u.status !== statusFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !(u.department || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, search, deptFilter, statusFilter]);

  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;
  const invitedCount = users.filter((u) => u.status === 'INVITED').length;
  const disabledCount = users.filter((u) => u.status === 'DISABLED').length;
  const statusStyles = isDark ? STATUS_BADGE_DARK : STATUS_BADGE_LIGHT;

  const assignableDepartments = useMemo(
    () => departments.filter((d) => isAdmin || d.code.toUpperCase() !== 'ADMINISTRATION'),
    [departments, isAdmin]
  );

  const invitePositionOptions = useMemo(
    () => getAllowedPositions(inviteDeptCode, isAdmin),
    [inviteDeptCode, isAdmin]
  );

  const editPositionOptions = useMemo(
    () => getAllowedPositions(editDeptCode, isAdmin),
    [editDeptCode, isAdmin]
  );

  function handleInviteDeptChange(nextDept: string) {
    setInviteDeptCode(nextDept);
    const allowed = getAllowedPositions(nextDept, isAdmin);
    if (allowed.length > 0 && !allowed.some((opt) => opt.value === invitePosition)) {
      setInvitePosition(allowed[0].value);
    }
  }

  function handleEditDeptChange(nextDept: string) {
    setEditDeptCode(nextDept);
    const allowed = getAllowedPositions(nextDept, isAdmin);
    if (allowed.length > 0 && !allowed.some((opt) => opt.value === editPosition)) {
      setEditPosition(allowed[0].value);
    }
  }

  async function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inviting) return;
    setInviteError(null);

    if (!inviteName.trim() || !inviteEmail.trim() || !inviteDeptCode) {
      setInviteError('Name, work email, and department are required');
      return;
    }

    const allowed = getAllowedPositions(inviteDeptCode, isAdmin);
    if (!allowed.some((opt) => opt.value === invitePosition)) {
      setInviteError('The selected position is not valid for this department');
      return;
    }

    setInviting(true);
    try {
      const res = await inviteUser({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        departmentCode: inviteDeptCode,
        position: invitePosition,
        role: invitePosition === 'SYSTEM_ADMIN' ? 'ADMIN' : 'STAFF',
      });
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteDeptCode('SALES_PROCUREMENT');
      setInvitePosition('OFFICER');
      setGeneratedLink({ title: 'Account setup link created', data: res });
      await loadData();
    } catch (err: unknown) {
      setInviteError(err instanceof ApiError ? err.message : 'Unable to onboard person');
    } finally {
      setInviting(false);
    }
  }

  function openEditModal(target: UserSummary) {
    const initialDept = target.departmentCode || assignableDepartments[0]?.code || 'SALES_PROCUREMENT';
    const allowed = getAllowedPositions(initialDept, isAdmin);
    const initialPos = allowed.some((opt) => opt.value === target.position)
      ? target.position
      : allowed[0]?.value ?? 'OFFICER';
    setEditingUser(target);
    setEditDeptCode(initialDept);
    setEditPosition(initialPos);
    setEditError(null);
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser || savingEdit) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      await updateUser(editingUser.id, {
        departmentCode: editDeptCode,
        position: editPosition,
      });
      setEditingUser(null);
      await loadData();
    } catch (err: unknown) {
      setEditError(err instanceof ApiError ? err.message : 'Unable to update department or position');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleDisable(target: UserSummary) {
    setBusyId(target.id);
    setError(null);
    try {
      const nextStatus: UserStatus = target.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
      await updateUser(target.id, { status: nextStatus });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to update account status');
    } finally {
      setBusyId(null);
    }
  }

  async function handleResetLink(target: UserSummary) {
    setBusyId(target.id);
    setError(null);
    try {
      const res = await createResetLink(target.id);
      setGeneratedLink({ title: 'Password reset link created', data: res });
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to create reset link');
    } finally {
      setBusyId(null);
    }
  }

  const cardClass = isDark ? 'sdss-admin-card' : 'sdss-glass-card';
  const bezelClass = isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel';
  const secondaryBtn = isDark ? 'sdss-btn-3d-ink' : 'sdss-btn-3d-secondary';
  const inputModalClass = isDark ? 'sdss-input-dark' : 'sdss-input';

  return (
    <AppShell
      eyebrow="Access & Identity Governance"
      title="People directory"
      description="Issue company accounts bound to construction departments, manage transfers, revoke departing staff, or dispatch one-time setup links."
      actions={
        <button
          type="button"
          onClick={() => {
            setInviteError(null);
            setInviteOpen(true);
          }}
          className="sdss-btn-3d h-10 px-4 text-xs"
        >
          <Plus size={15} weight="bold" aria-hidden="true" />
          Add person
        </button>
      }
    >
      <div className="sdss-launch space-y-6">
        {error && (
          <div
            role="alert"
            className={`rounded-xl border px-4 py-3 text-sm ${
              isDark
                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                : 'border-red-200 bg-red-50 text-[#dc2626]'
            }`}
          >
            {error}
          </div>
        )}

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Total personnel
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-[#333333] bg-[#1c1c1c] text-white'
                    : 'border-[#e5e7eb] bg-[#faf9f7] text-[#222222]'
                }`}
              >
                <Users size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {users.length}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Across {departments.length} departments
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Active accounts
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-[#4ade80]'
                    : 'border-emerald-200 bg-emerald-50 text-[#16a34a]'
                }`}
              >
                <CheckCircle size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {activeCount}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-emerald-400/90' : 'text-[#16a34a]'}`}>
              Verified session access
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Pending setup
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-[#333333] bg-[#1c1c1c] text-white'
                    : 'border-[#e5e7eb] bg-[#faf9f7] text-[#222222]'
                }`}
              >
                <EnvelopeSimple size={16} weight="regular" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {invitedCount}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              24h onboarding links active
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Disabled accounts
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  isDark
                    ? 'border-[#333333] bg-[#1c1c1c] text-[#a1a1aa]'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                <Prohibit size={16} weight="bold" aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-extrabold tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
              {disabledCount}
            </p>
            <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Revoked refresh tokens
            </p>
          </div>
        </div>

        {/* Interactive Graph Illustrations */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DepartmentHeadcountChart
              users={users}
              departments={departments}
              selectedDept={deptFilter}
              onSelectDept={setDeptFilter}
            />
          </div>
          <div className="lg:col-span-5">
            <AccountLifecycleDonut
              users={users}
              selectedStatus={statusFilter}
              onSelectStatus={setStatusFilter}
            />
          </div>
        </div>

        {/* Framed Personnel Table */}
        <div className={bezelClass}>
          <div className={`${cardClass} overflow-hidden`}>
            <div
              className={`flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
              }`}
            >
              <div>
                <h2 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  Company directory
                </h2>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Showing {filteredUsers.length} of {users.length} accounts
                  {deptFilter ? ` - Unit: ${deptFilter}` : ''}
                  {statusFilter ? ` - Status: ${statusFilter}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {(deptFilter || statusFilter || search) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeptFilter('');
                      setStatusFilter('');
                      setSearch('');
                    }}
                    className={`h-9 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      isDark
                        ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8] hover:border-[#52525b] hover:text-white'
                        : 'border-[#d4d4d4] bg-white text-[#484848] hover:border-[#111827] hover:text-[#111827]'
                    }`}
                  >
                    Reset filters
                  </button>
                )}
                <div className="relative w-full sm:w-64">
                  <MagnifyingGlass
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by name or email..."
                    aria-label="Filter people directory"
                    className={`h-9 w-full rounded-lg border pl-9 pr-3 text-xs focus:outline-none ${
                      isDark
                        ? 'border-[#333333] bg-[#0e0e0e] text-white placeholder:text-[#71717a] focus:border-[#a1a1aa]'
                        : 'border-[#d4d4d4] bg-white text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827]'
                    }`}
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className={`p-8 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Loading people directory...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className={`p-10 text-center text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                No personnel accounts match the active filter criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr
                      className={`border-b text-xs font-semibold uppercase tracking-wider ${
                        isDark
                          ? 'border-[#262626] bg-[#1a1a1a] text-[#a1a1aa]'
                          : 'border-[#ebebeb] bg-[#faf9f7] text-[#6a6a6a]'
                      }`}
                    >
                      <th className="px-5 py-3.5">Person</th>
                      <th className="px-5 py-3.5">Department</th>
                      <th className="px-5 py-3.5">Position</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                    {filteredUsers.map((u) => {
                      const isSelf = currentUser?.id === u.id;
                      const isProtectedAdmin = !isAdmin && u.role === 'ADMIN';
                      const isBusy = busyId === u.id;
                      const canReset =
                        !isProtectedAdmin && (u.status === 'ACTIVE' || u.status === 'INVITED');
                      const canToggleDisable =
                        !isSelf &&
                        !isProtectedAdmin &&
                        (u.status === 'ACTIVE' || u.status === 'DISABLED');

                      return (
                        <tr
                          key={u.id}
                          className={`transition-colors ${
                            isDark ? 'hover:bg-[#1c1c1c]/70' : 'hover:bg-[#faf9f7]'
                          }`}
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                                  isDark
                                    ? 'border-[#333333] bg-[#222222] text-white'
                                    : 'border-[#e5e7eb] bg-[#f4f3f0] text-[#222222]'
                                }`}
                              >
                                {getInitials(u.name)}
                              </span>
                              <div className="min-w-0">
                                <p className={`truncate font-semibold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                                  {u.name}
                                </p>
                                <p className={`truncate text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  {u.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                isDark
                                  ? 'border-[#333333] bg-[#1c1c1c] text-[#e4e4e7]'
                                  : 'border-[#ebebeb] bg-[#faf9f7] text-[#484848]'
                              }`}
                            >
                              {u.department || 'Unassigned'}
                            </span>
                          </td>
                          <td className={`px-5 py-4 text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                            {formatPosition(u.position, u.departmentCode)}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyles[u.status]}`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {!isProtectedAdmin && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditModal(u)}
                                  className={`${secondaryBtn} h-8 px-3 text-xs disabled:opacity-50`}
                                >
                                  Move
                                </button>
                              )}
                              {canReset && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleResetLink(u)}
                                  className={`${secondaryBtn} h-8 px-3 text-xs disabled:opacity-50`}
                                >
                                  Reset link
                                </button>
                              )}
                              {canToggleDisable && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleDisable(u)}
                                  className={`inline-flex h-8 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                                    u.status === 'DISABLED'
                                      ? isDark
                                        ? 'border-emerald-500/40 bg-emerald-500/15 text-[#4ade80] hover:bg-emerald-500/25'
                                        : 'border-emerald-300 bg-emerald-50 text-[#15803d] hover:bg-emerald-100'
                                      : isDark
                                      ? 'border-red-500/35 bg-red-500/10 text-[#f87171] hover:bg-red-500/20'
                                      : 'border-red-200 bg-red-50 text-[#dc2626] hover:bg-red-100'
                                  }`}
                                >
                                  {u.status === 'DISABLED' ? 'Enable' : 'Disable'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
        >
          <div className={`${isDark ? 'sdss-media-frame-dark' : 'sdss-media-frame'} w-full max-w-md`}>
            <div
              className={`rounded-[14px] border p-6 ${
                isDark
                  ? 'border-[#262626] bg-[#141414] text-white'
                  : 'border-[#ebebeb] bg-white text-[#222222]'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2
                    id="invite-modal-title"
                    className={`text-lg font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                  >
                    Add person
                  </h2>
                  <p className={`mt-1 text-xs leading-5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Department and position determine default library access. A 24-hour setup link will be created.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  aria-label="Close add person dialog"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                    isDark
                      ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8] hover:text-white'
                      : 'border-[#e5e7eb] bg-[#faf9f7] text-[#595959] hover:text-[#222222]'
                  }`}
                >
                  <X size={15} weight="bold" />
                </button>
              </div>

              <form onSubmit={handleInviteSubmit} noValidate className="mt-5 space-y-4">
                {inviteError && (
                  <div
                    role="alert"
                    className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                      isDark
                        ? 'border-red-500/40 bg-red-500/15 text-red-300'
                        : 'border-red-200 bg-red-50 text-[#dc2626]'
                    }`}
                  >
                    {inviteError}
                  </div>
                )}

                <div>
                  <label htmlFor="invite-name" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Full name
                  </label>
                  <input
                    id="invite-name"
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    className={inputModalClass}
                    placeholder="Daniel Mollel"
                  />
                </div>

                <div>
                  <label htmlFor="invite-email" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Work email
                  </label>
                  <input
                    id="invite-email"
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className={inputModalClass}
                    placeholder="daniel.mollel@company.com"
                  />
                </div>

                <div>
                  <label htmlFor="invite-dept" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-[#d4d4d8]' : 'text-[#484848]'}`}>
                    Department
                  </label>
                  <select
                    id="invite-dept"
                    value={inviteDeptCode}
                    onChange={(e) => handleInviteDeptChange(e.target.value)}
                    className={inputModalClass}
                  >
                    {assignableDepartments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="invite-position" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-[#d4d4d8]' : 'text-[#484848]'}`}>
                    Position
                  </label>
                  <select
                    id="invite-position"
                    value={invitePosition}
                    disabled={invitePositionOptions.length <= 1}
                    onChange={(e) => setInvitePosition(e.target.value as UserPosition)}
                    className={`${inputModalClass} disabled:opacity-80`}
                  >
                    {invitePositionOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className={`mt-1.5 text-[11px] ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
                    {inviteDeptCode === 'EXECUTIVES'
                      ? 'Executives hold executive access directly and do not have officer or staff sub-roles.'
                      : inviteDeptCode === 'ADMINISTRATION'
                      ? 'Administration accounts automatically receive System Administrator platform access.'
                      : 'Department Heads manage their department collections and can request cross-department access.'}
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setInviteOpen(false)}
                    className={`${secondaryBtn} h-10 px-4 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="sdss-btn-3d h-10 px-4 text-xs"
                  >
                    {inviting ? 'Creating link...' : 'Create setup link'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className={`${isDark ? 'sdss-media-frame-dark' : 'sdss-media-frame'} w-full max-w-md`}>
            <div
              className={`rounded-[14px] border p-6 ${
                isDark
                  ? 'border-[#262626] bg-[#141414] text-white'
                  : 'border-[#ebebeb] bg-white text-[#222222]'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2
                    id="edit-modal-title"
                    className={`text-lg font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#0f172a]'}`}
                  >
                    Update department and position
                  </h2>
                  <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {editingUser.name} ({editingUser.email})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  aria-label="Close edit dialog"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                    isDark
                      ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8] hover:text-white'
                      : 'border-[#e5e7eb] bg-[#faf9f7] text-[#595959] hover:text-[#222222]'
                  }`}
                >
                  <X size={15} weight="bold" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} noValidate className="mt-5 space-y-4">
                {editError && (
                  <div
                    role="alert"
                    className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                      isDark
                        ? 'border-red-500/40 bg-red-500/15 text-red-300'
                        : 'border-red-200 bg-red-50 text-[#dc2626]'
                    }`}
                  >
                    {editError}
                  </div>
                )}

                <div>
                  <label htmlFor="edit-dept" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-[#d4d4d8]' : 'text-[#484848]'}`}>
                    Department
                  </label>
                  <select
                    id="edit-dept"
                    value={editDeptCode}
                    onChange={(e) => handleEditDeptChange(e.target.value)}
                    className={inputModalClass}
                  >
                    {assignableDepartments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-position" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-[#d4d4d8]' : 'text-[#484848]'}`}>
                    Position
                  </label>
                  <select
                    id="edit-position"
                    value={editPosition}
                    disabled={editPositionOptions.length <= 1}
                    onChange={(e) => setEditPosition(e.target.value as UserPosition)}
                    className={`${inputModalClass} disabled:opacity-80`}
                  >
                    {editPositionOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className={`${secondaryBtn} h-10 px-4 text-xs`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="sdss-btn-3d h-10 px-4 text-xs"
                  >
                    {savingEdit ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {generatedLink && (
        <ActionLinkModal
          title={generatedLink.title}
          recipientEmail={generatedLink.data.user.email}
          actionUrl={generatedLink.data.actionUrl}
          expiresAt={generatedLink.data.expiresAt}
          emailSent={generatedLink.data.emailSent}
          emailStatusMessage={generatedLink.data.emailStatusMessage}
          onClose={() => setGeneratedLink(null)}
        />
      )}
    </AppShell>
  );
}
