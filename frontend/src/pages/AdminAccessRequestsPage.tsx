import { useCallback, useEffect, useState } from 'react';
import {
  approveAccessRequest,
  listAccessRequests,
  rejectAccessRequest,
  type ActionLinkResponse,
} from '../api/admin';
import type { UserStatus, UserSummary } from '../api/auth';
import { ApiError } from '../api/client';
import { ActionLinkModal } from '../components/ActionLinkModal';
import { AppShell } from '../components/AppShell';

const STATUS_BADGE: Record<UserStatus, string> = {
  PENDING: 'bg-[#fffbeb] text-[#92400e] border-[#fde68a]',
  INVITED: 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
  ACTIVE: 'bg-[#ecfdf5] text-[#166534] border-[#a7f3d0]',
  REJECTED: 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]',
  DISABLED: 'bg-[#f2f2f2] text-[#6a6a6a] border-[#dddddd]',
};

export function AdminAccessRequestsPage() {
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [requests, setRequests] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approvedLink, setApprovedLink] = useState<ActionLinkResponse | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAccessRequests(filter === 'PENDING' ? 'PENDING' : undefined);
      setRequests(data);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load access requests');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function handleApprove(user: UserSummary) {
    setBusyId(user.id);
    setError(null);
    try {
      const result = await approveAccessRequest(user.id);
      setApprovedLink(result);
      await loadRequests();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to approve request');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(user: UserSummary) {
    setBusyId(user.id);
    setError(null);
    try {
      await rejectAccessRequest(user.id);
      await loadRequests();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to reject request');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell
      title="Access requests"
      description="Confirm each requester's identity and department before approving access."
      actions={
        <div className="inline-flex rounded-lg border border-[#dddddd] bg-white p-1">
          <button
            type="button"
            onClick={() => setFilter('PENDING')}
            className={`h-9 rounded-md px-3 text-sm font-medium transition-colors ${
              filter === 'PENDING' ? 'bg-[#222222] text-white' : 'text-[#6a6a6a] hover:text-[#222222]'
            }`}
          >
            Pending
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`h-9 rounded-md px-3 text-sm font-medium transition-colors ${
              filter === 'ALL' ? 'bg-[#222222] text-white' : 'text-[#6a6a6a] hover:text-[#222222]'
            }`}
          >
            All requests
          </button>
        </div>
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
          Loading access requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-[14px] border border-[#ebebeb] bg-white p-8 text-sm text-[#6a6a6a]">
          {filter === 'PENDING'
            ? 'No pending access requests right now.'
            : 'No access requests have been submitted yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const isBusy = busyId === req.id;
            return (
              <article
                key={req.id}
                className="rounded-[14px] border border-[#ebebeb] bg-white p-5 sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-[#222222]">{req.name}</h2>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[req.status]}`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <p className="text-sm text-[#6a6a6a]">
                      {req.email} | {req.department || 'No department'}
                    </p>
                    {req.requestReason && (
                      <p className="pt-1 text-sm leading-relaxed text-[#3f3f3f]">
                        {req.requestReason}
                      </p>
                    )}
                    <p className="text-xs text-[#6a6a6a]">
                      Submitted {new Date(req.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {req.status === 'PENDING' && (
                    <div className="flex shrink-0 flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(req)}
                        className="inline-flex h-11 items-center justify-center rounded-lg bg-[#e00b41] px-4 text-sm font-medium text-white hover:bg-[#c10938] disabled:bg-[#f3a6b8] transition-colors"
                      >
                        {isBusy ? 'Working...' : 'Approve and create link'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReject(req)}
                        className="inline-flex h-11 items-center justify-center rounded-lg border border-[#dddddd] bg-white px-4 text-sm font-medium text-[#222222] hover:bg-[#f7f7f7] disabled:opacity-50 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {approvedLink && (
        <ActionLinkModal
          title="Setup link created"
          recipientEmail={approvedLink.user.email}
          actionUrl={approvedLink.actionUrl}
          expiresAt={approvedLink.expiresAt}
          emailSent={approvedLink.emailSent}
          emailStatusMessage={approvedLink.emailStatusMessage}
          onClose={() => setApprovedLink(null)}
        />
      )}
    </AppShell>
  );
}
