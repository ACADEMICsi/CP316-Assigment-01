import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, X } from '@phosphor-icons/react';
import {
  createResetLink,
  inviteUser,
  listUsers,
  updateUser,
  type ActionLinkResponse,
} from '../api/admin';
import type { UserRole, UserStatus, UserSummary } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ActionLinkModal } from '../components/ActionLinkModal';
import { AppShell } from '../components/AppShell';

const STATUS_BADGE: Record<UserStatus, string> = {
  PENDING: 'bg-[#fffbeb] text-[#92400e] border-[#fde68a]',
  INVITED: 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
  ACTIVE: 'bg-[#ecfdf5] text-[#166534] border-[#a7f3d0]',
  REJECTED: 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]',
  DISABLED: 'bg-[#f2f2f2] text-[#6a6a6a] border-[#dddddd]',
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserSummary[]>([]);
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
  const [inviteDepartment, setInviteDepartment] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('STAFF');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await listUsers());
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inviting) return;
    setInviteError(null);

    if (!inviteName.trim() || !inviteEmail.trim()) {
      setInviteError('Name and email are required');
      return;
    }

    setInviting(true);
    try {
      const res = await inviteUser({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        department: inviteDepartment.trim() || undefined,
        role: inviteRole,
      });
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteDepartment('');
      setInviteRole('STAFF');
      setGeneratedLink({ title: 'Invite setup link created', data: res });
      await loadUsers();
    } catch (err: unknown) {
      setInviteError(err instanceof ApiError ? err.message : 'Unable to invite user');
    } finally {
      setInviting(false);
    }
  }

  async function handleToggleDisable(target: UserSummary) {
    setBusyId(target.id);
    setError(null);
    try {
      const nextStatus: UserStatus = target.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
      await updateUser(target.id, { status: nextStatus });
      await loadUsers();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to update user status');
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
      title="Users"
      description="Invite staff or administrators, disable accounts, and issue one-time password reset links."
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
          Invite user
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
          Loading users...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-[#ebebeb] bg-white">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#ebebeb] text-xs font-medium text-[#6a6a6a]">
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebebeb]">
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isBusy = busyId === u.id;
                const canReset = u.status === 'ACTIVE' || u.status === 'INVITED';
                const canToggleDisable = !isSelf && (u.status === 'ACTIVE' || u.status === 'DISABLED');

                return (
                  <tr key={u.id} className="hover:bg-[#f7f7f7]/70 transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#222222]">{u.name}</p>
                      <p className="text-xs text-[#6a6a6a]">{u.email}</p>
                    </td>
                    <td className="px-5 py-4 text-[#3f3f3f]">{u.department || '-'}</td>
                    <td className="px-5 py-4 font-medium text-[#222222]">{u.role}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[u.status]}`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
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
                  Invite user
                </h2>
                <p className="mt-1 text-sm text-[#6a6a6a]">
                  Creates an invited account and generates a one-time 24-hour setup link.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close invite dialog"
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
                  placeholder="daniel.mollel@organisation.org"
                />
              </div>

              <div>
                <label htmlFor="invite-dept" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Department (optional)
                </label>
                <input
                  id="invite-dept"
                  type="text"
                  value={inviteDepartment}
                  onChange={(e) => setInviteDepartment(e.target.value)}
                  className="sdss-input"
                  placeholder="Finance"
                />
              </div>

              <div>
                <label htmlFor="invite-role" className="block text-sm font-medium text-[#222222] mb-1.5">
                  Role
                </label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="sdss-input"
                >
                  <option value="STAFF">Staff</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </div>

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
                  {inviting ? 'Creating link...' : 'Create invite link'}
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
