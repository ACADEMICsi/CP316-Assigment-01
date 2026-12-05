import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, X } from '@phosphor-icons/react';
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
  type UserRole,
  type UserStatus,
  type UserSummary,
} from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ActionLinkModal } from '../components/ActionLinkModal';
import { AppShell } from '../components/AppShell';

const STATUS_BADGE: Record<UserStatus, string> = {
  INVITED: 'border-blue-500/30 bg-blue-500/15 text-[#3b82f6]',
  ACTIVE: 'border-emerald-500/30 bg-emerald-500/15 text-[#22c55e]',
  DISABLED: 'border-slate-600 bg-slate-800 text-slate-300',
  PENDING: 'border-amber-500/30 bg-amber-500/15 text-[#f59e0b]',
  REJECTED: 'border-red-500/30 bg-red-500/15 text-[#ef4444]',
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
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

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDeptCode, setInviteDeptCode] = useState('SALES_PROCUREMENT');
  const [invitePosition, setInvitePosition] = useState<UserPosition>('OFFICER');
  const [inviteRole, setInviteRole] = useState<UserRole>('STAFF');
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

  async function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inviting) return;
    setInviteError(null);

    if (!inviteName.trim() || !inviteEmail.trim() || !inviteDeptCode) {
      setInviteError('Name, work email, and department are required');
      return;
    }

    setInviting(true);
    try {
      const res = await inviteUser({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        departmentCode: inviteDeptCode,
        position: invitePosition,
        role: isAdmin ? inviteRole : 'STAFF',
      });
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteDeptCode('SALES_PROCUREMENT');
      setInvitePosition('OFFICER');
      setInviteRole('STAFF');
      setGeneratedLink({ title: 'Account setup link created', data: res });
      await loadData();
    } catch (err: unknown) {
      setInviteError(err instanceof ApiError ? err.message : 'Unable to onboard person');
    } finally {
      setInviting(false);
    }
  }

  function openEditModal(target: UserSummary) {
    setEditingUser(target);
    setEditDeptCode(target.departmentCode || departments[0]?.code || 'SALES_PROCUREMENT');
    setEditPosition(target.position);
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

  return (
    <AppShell
      theme="dark"
      title="People directory"
      description="Onboard staff with department and position, update transfers, disable departing accounts, or send password reset links."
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
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#243247] bg-[#1e293b] p-8 text-sm text-slate-400">
          Loading people directory...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#243247] bg-[#1e293b]">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#243247] bg-[#111c2e] text-xs font-semibold text-slate-400">
                <th className="px-5 py-3.5">Person</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Position</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#243247]">
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isProtectedAdmin = !isAdmin && u.role === 'ADMIN';
                const isBusy = busyId === u.id;
                const canReset = !isProtectedAdmin && (u.status === 'ACTIVE' || u.status === 'INVITED');
                const canToggleDisable =
                  !isSelf && !isProtectedAdmin && (u.status === 'ACTIVE' || u.status === 'DISABLED');

                return (
                  <tr key={u.id} className="hover:bg-[#111c2e]/50 transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-medium text-white">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-300">{u.department || '-'}</td>
                    <td className="px-5 py-4 text-slate-200">{formatPosition(u.position)}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[u.status]}`}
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
                            className="h-8 rounded-lg border border-[#334155] bg-[#111c2e] px-3 text-xs font-medium text-slate-200 hover:border-[#3b82f6] disabled:opacity-50"
                          >
                            Move
                          </button>
                        )}
                        {canReset && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleResetLink(u)}
                            className="h-8 rounded-lg border border-[#334155] bg-[#111c2e] px-3 text-xs font-medium text-slate-200 hover:border-[#3b82f6] disabled:opacity-50"
                          >
                            Reset link
                          </button>
                        )}
                        {canToggleDisable && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleDisable(u)}
                            className="h-8 rounded-lg border border-[#334155] bg-[#111c2e] px-3 text-xs font-medium text-slate-200 hover:border-[#ef4444] disabled:opacity-50"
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

      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#243247] bg-[#1e293b] p-6 text-slate-100 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 id="invite-modal-title" className="text-lg font-semibold text-white">
                  Add person
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Department and position determine default library access. A 24-hour setup link will be created.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close add person dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#111c2e] text-slate-300"
              >
                <X size={15} weight="regular" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} noValidate className="mt-5 space-y-4">
              {inviteError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-300"
                >
                  {inviteError}
                </div>
              )}

              <div>
                <label htmlFor="invite-name" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Full name
                </label>
                <input
                  id="invite-name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="sdss-input-dark"
                  placeholder="Daniel Mollel"
                />
              </div>

              <div>
                <label htmlFor="invite-email" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Work email
                </label>
                <input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="sdss-input-dark"
                  placeholder="daniel.mollel@company.com"
                />
              </div>

              <div>
                <label htmlFor="invite-dept" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Department
                </label>
                <select
                  id="invite-dept"
                  value={inviteDeptCode}
                  onChange={(e) => setInviteDeptCode(e.target.value)}
                  className="sdss-input-dark"
                >
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="invite-position" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Position
                </label>
                <select
                  id="invite-position"
                  value={invitePosition}
                  onChange={(e) => setInvitePosition(e.target.value as UserPosition)}
                  className="sdss-input-dark"
                >
                  <option value="OFFICER">Officer</option>
                  <option value="HEAD">Department Head</option>
                  {isAdmin && <option value="SYSTEM_ADMIN">System Administrator</option>}
                </select>
              </div>

              {isAdmin && (
                <div>
                  <label htmlFor="invite-role" className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Platform role
                  </label>
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as UserRole)}
                    className="sdss-input-dark"
                  >
                    <option value="STAFF">Staff</option>
                    <option value="ADMIN">System Administrator</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="h-10 rounded-lg border border-[#334155] bg-[#111c2e] px-4 text-xs font-semibold text-slate-200"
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
      )}

      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#243247] bg-[#1e293b] p-6 text-slate-100 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 id="edit-modal-title" className="text-lg font-semibold text-white">
                  Update department and position
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {editingUser.name} ({editingUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close edit dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#111c2e] text-slate-300"
              >
                <X size={15} weight="regular" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} noValidate className="mt-5 space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-300"
                >
                  {editError}
                </div>
              )}

              <div>
                <label htmlFor="edit-dept" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Department
                </label>
                <select
                  id="edit-dept"
                  value={editDeptCode}
                  onChange={(e) => setEditDeptCode(e.target.value)}
                  className="sdss-input-dark"
                >
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-position" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Position
                </label>
                <select
                  id="edit-position"
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value as UserPosition)}
                  className="sdss-input-dark"
                >
                  <option value="OFFICER">Officer</option>
                  <option value="HEAD">Department Head</option>
                  {isAdmin && <option value="SYSTEM_ADMIN">System Administrator</option>}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="h-10 rounded-lg border border-[#334155] bg-[#111c2e] px-4 text-xs font-semibold text-slate-200"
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
