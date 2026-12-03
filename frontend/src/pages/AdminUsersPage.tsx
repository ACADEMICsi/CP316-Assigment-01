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
  INVITED: 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
  ACTIVE: 'bg-[#ecfdf5] text-[#166534] border-[#a7f3d0]',
  DISABLED: 'bg-[#f2f2f2] text-[#6a6a6a] border-[#dddddd]',
  PENDING: 'bg-[#fffbeb] text-[#92400e] border-[#fde68a]',
  REJECTED: 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]',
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

  // Add person modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDeptCode, setInviteDeptCode] = useState('SALES_PROCUREMENT');
  const [invitePosition, setInvitePosition] = useState<UserPosition>('OFFICER');
  const [inviteRole, setInviteRole] = useState<UserRole>('STAFF');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Edit department/position modal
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
      title="People"
      description="Onboard staff with department and position, update transfers, disable departing accounts, or send password reset links."
      actions={
        <button
          type="button"
          onClick={() => {
            setInviteError(null);
            setInviteOpen(true);
          }}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#e00b41] px-4 text-sm font-medium text-white hover:bg-[#c10938] transition-colors"
        >
          <Plus size={16} weight="regular" aria-hidden="true" />
          Add person
        </button>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-[#c13515]/30 bg-[#fff5f5] px-4 py-3 text-sm text-[#c13515]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[14px] border border-[#ebebeb] bg-white p-8 text-sm text-[#6a6a6a]">
          Loading people directory...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-[#ebebeb] bg-white">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#ebebeb] text-xs font-medium text-[#6a6a6a]">
                <th className="px-5 py-3.5">Person</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Position</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebebeb]">
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isProtectedAdmin = !isAdmin && u.role === 'ADMIN';
                const isBusy = busyId === u.id;
                const canReset = !isProtectedAdmin && (u.status === 'ACTIVE' || u.status === 'INVITED');
                const canToggleDisable =
                  !isSelf && !isProtectedAdmin && (u.status === 'ACTIVE' || u.status === 'DISABLED');

                return (
                  <tr key={u.id} className="hover:bg-[#f7f7f7]/70 transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#222222]">{u.name}</p>
                      <p className="text-xs text-[#6a6a6a]">{u.email}</p>
                    </td>
                    <td className="px-5 py-4 text-[#3f3f3f]">{u.department || '-'}</td>
                    <td className="px-5 py-4 text-[#222222]">{formatPosition(u.position)}</td>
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
                            className="h-9 rounded-lg border border-[#dddddd] bg-white px-3 text-xs font-medium text-[#222222] hover:bg-[#f7f7f7] disabled:opacity-50"
                          >
                            Move
                          </button>
                        )}
                        {canReset && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleResetLink(u)}
                            className="h-9 rounded-lg border border-[#dddddd] bg-white px-3 text-xs font-medium text-[#222222] hover:bg-[#f7f7f7] disabled:opacity-50"
                          >
                            Reset link
                          </button>
                        )}
                        {canToggleDisable && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleDisable(u)}
                            className="h-9 rounded-lg border border-[#dddddd] bg-white px-3 text-xs font-medium text-[#222222] hover:bg-[#f7f7f7] disabled:opacity-50"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
        >
          <div className="w-full max-w-md rounded-[14px] bg-white p-6 sdss-card-shadow">
            <div className="flex items-start justify-between">
              <div>
                <h2 id="invite-modal-title" className="text-lg font-semibold text-[#222222]">
                  Add person
                </h2>
                <p className="mt-1 text-sm text-[#6a6a6a]">
                  Department and position determine default library access. A 24-hour setup link
                  will be created.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close add person dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#f2f2f2] text-[#222222]"
              >
                <X size={16} weight="regular" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} noValidate className="mt-5 space-y-4">
              {inviteError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#c13515]/30 bg-[#fff5f5] px-4 py-3 text-sm text-[#c13515]"
                >
                  {inviteError}
                </div>
              )}

              <div>
                <label htmlFor="invite-name" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Full name
                </label>
                <input
                  id="invite-name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="sdss-input"
                  placeholder="Daniel Mollel"
                />
              </div>

              <div>
                <label htmlFor="invite-email" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Work email
                </label>
                <input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="sdss-input"
                  placeholder="daniel.mollel@company.com"
                />
              </div>

              <div>
                <label htmlFor="invite-dept" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Department
                </label>
                <select
                  id="invite-dept"
                  value={inviteDeptCode}
                  onChange={(e) => setInviteDeptCode(e.target.value)}
                  className="sdss-input"
                >
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="invite-position" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Position
                </label>
                <select
                  id="invite-position"
                  value={invitePosition}
                  onChange={(e) => setInvitePosition(e.target.value as UserPosition)}
                  className="sdss-input"
                >
                  <option value="OFFICER">Officer</option>
                  <option value="HEAD">Department Head</option>
                  {isAdmin && <option value="SYSTEM_ADMIN">System Administrator</option>}
                </select>
              </div>

              {isAdmin && (
                <div>
                  <label htmlFor="invite-role" className="block text-sm font-medium text-[#222222] mb-1.5">
                    Platform role
                  </label>
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as UserRole)}
                    className="sdss-input"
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
                  className="h-11 rounded-lg border border-[#dddddd] bg-white px-4 text-sm font-medium text-[#222222]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="h-11 rounded-lg bg-[#e00b41] px-5 text-sm font-medium text-white hover:bg-[#c10938] disabled:bg-[#f3a6b8]"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="w-full max-w-md rounded-[14px] bg-white p-6 sdss-card-shadow">
            <div className="flex items-start justify-between">
              <div>
                <h2 id="edit-modal-title" className="text-lg font-semibold text-[#222222]">
                  Update department and position
                </h2>
                <p className="mt-1 text-sm text-[#6a6a6a]">
                  {editingUser.name} ({editingUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close edit dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#f2f2f2] text-[#222222]"
              >
                <X size={16} weight="regular" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} noValidate className="mt-5 space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#c13515]/30 bg-[#fff5f5] px-4 py-3 text-sm text-[#c13515]"
                >
                  {editError}
                </div>
              )}

              <div>
                <label htmlFor="edit-dept" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Department
                </label>
                <select
                  id="edit-dept"
                  value={editDeptCode}
                  onChange={(e) => setEditDeptCode(e.target.value)}
                  className="sdss-input"
                >
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-position" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Position
                </label>
                <select
                  id="edit-position"
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value as UserPosition)}
                  className="sdss-input"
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
                  className="h-11 rounded-lg border border-[#dddddd] bg-white px-4 text-sm font-medium text-[#222222]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="h-11 rounded-lg bg-[#e00b41] px-5 text-sm font-medium text-white hover:bg-[#c10938] disabled:bg-[#f3a6b8]"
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
