import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  FolderSimple,
  Key,
  LockSimple,
  PaperPlaneTilt,
  Plus,
  Trash,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import {
  addGroupMember,
  createAccessRequest,
  createCollection,
  createGrant,
  createGroup,
  decideAccessRequest,
  listAccessRequests,
  listApiClients,
  listCollections,
  listGrants,
  listGroups,
  removeGroupMember,
  revokeGrant,
  updateCollection,
  type AccessPermission,
  type AccessRequestScope,
  type AccessRequestSummary,
  type ApiClientSummary,
  type CollectionSummary,
  type GrantSummary,
  type GroupSummary,
  type PrincipalType,
} from '../api/access';
import { listDepartments, listUsers, type DepartmentSummary } from '../api/admin';
import { canManagePeople, type UserSummary } from '../api/auth';
import { ApiError } from '../api/client';
import { formatDateTime } from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

type TabKey = 'collections' | 'requests' | 'grants' | 'groups';

export function AccessControlPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === 'ADMIN';
  const isHead = user?.position === 'HEAD';
  const canSeeUsers = canManagePeople(user);

  const initialTab = ((): TabKey => {
    const t = searchParams.get('tab');
    if (t === 'requests' || t === 'grants' || (t === 'groups' && isAdmin)) return t;
    return 'collections';
  })();

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequestSummary[]>([]);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [grants, setGrants] = useState<GrantSummary[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [clients, setClients] = useState<ApiClientSummary[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Cross-department access request form (Department Heads)
  const [reqCollectionId, setReqCollectionId] = useState('');
  const [reqPermission, setReqPermission] = useState<'READ' | 'SUBMIT'>('READ');
  const [reqScope, setReqScope] = useState<AccessRequestScope>('DEPARTMENT');
  const [reqExpiresDate, setReqExpiresDate] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [decidingReqId, setDecidingReqId] = useState<string | null>(null);
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});

  // Grant filter & form
  const [grantCollectionFilter, setGrantCollectionFilter] = useState('');
  const [grantPrincipalType, setGrantPrincipalType] = useState<PrincipalType>('GROUP');
  const [grantPrincipalId, setGrantPrincipalId] = useState('');
  const [grantCollectionId, setGrantCollectionId] = useState('');
  const [grantPermission, setGrantPermission] = useState<AccessPermission>('READ');
  const [grantExpiresDate, setGrantExpiresDate] = useState('');
  const [grantReason, setGrantReason] = useState('');
  const [submittingGrant, setSubmittingGrant] = useState(false);

  // New collection form (Admin)
  const [newColCode, setNewColCode] = useState('');
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColDept, setNewColDept] = useState('');
  const [newColSubjectView, setNewColSubjectView] = useState(false);

  // New group form (Admin)
  const [newGroupCode, setNewGroupCode] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [memberAddGroupId, setMemberAddGroupId] = useState('');
  const [memberAddUserId, setMemberAddUserId] = useState('');

  const managedCollections = useMemo(
    () =>
      collections.filter(
        (c) => isAdmin || c.callerPermissions.includes('MANAGE')
      ),
    [collections, isAdmin]
  );

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'requests' || t === 'grants' || t === 'collections' || (t === 'groups' && isAdmin)) {
      setTab(t);
    }
  }, [searchParams, isAdmin]);

  const requestableCollections = useMemo(
    () =>
      collections.filter(
        (c) => !c.sandbox && !c.callerPermissions.includes('MANAGE')
      ),
    [collections]
  );

  const pendingIncomingCount = useMemo(
    () => accessRequests.filter((r) => r.callerCanDecide).length,
    [accessRequests]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cols, depts] = await Promise.all([
        listCollections(),
        listDepartments(),
      ]);
      setCollections(cols);
      setDepartments(depts);

      try {
        setGrants(await listGrants());
      } catch {
        setGrants([]);
      }

      if (isAdmin || isHead) {
        try {
          setAccessRequests(await listAccessRequests());
        } catch {
          setAccessRequests([]);
        }
      } else {
        setAccessRequests([]);
      }

      if (isAdmin) {
        try {
          setGroups(await listGroups());
        } catch {
          setGroups([]);
        }
      } else {
        setGroups([]);
      }

      if (canSeeUsers) {
        try {
          setUsers(await listUsers());
        } catch {
          setUsers([]);
        }
      }
      if (isAdmin) {
        try {
          setClients(await listApiClients());
        } catch {
          setClients([]);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load access control data');
    } finally {
      setLoading(false);
    }
  }, [canSeeUsers, isAdmin, isHead]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredGrants = useMemo(() => {
    if (!grantCollectionFilter) return grants;
    return grants.filter((g) => g.collectionId === grantCollectionFilter);
  }, [grants, grantCollectionFilter]);

  async function handleToggleSubjectView(col: CollectionSummary) {
    setError(null);
    setNotice(null);
    try {
      const updated = await updateCollection(col.id, {
        subjectCanView: !col.subjectCanView,
      });
      setCollections((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setNotice(`Updated subject visibility for ${updated.name}.`);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Failed to update collection');
    }
  }

  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createCollection({
        code: newColCode,
        name: newColName,
        description: newColDesc || undefined,
        ownerDepartmentCode: newColDept || undefined,
        subjectCanView: newColSubjectView,
      });
      setNewColCode('');
      setNewColName('');
      setNewColDesc('');
      setNewColDept('');
      setNewColSubjectView(false);
      setNotice('Collection created.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to create collection');
    }
  }

  async function handleCreateGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!grantCollectionId || !grantPrincipalId) {
      setError('Select a collection and principal.');
      return;
    }
    setSubmittingGrant(true);
    setError(null);
    setNotice(null);
    try {
      const expiresAt = grantExpiresDate
        ? new Date(`${grantExpiresDate}T23:59:59Z`).toISOString()
        : null;
      await createGrant({
        principalType: grantPrincipalType,
        principalId: grantPrincipalId,
        collectionId: grantCollectionId,
        permission: grantPermission,
        expiresAt,
        reason: grantReason || undefined,
      });
      setGrantReason('');
      setGrantExpiresDate('');
      setNotice('Access grant recorded.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to create grant');
    } finally {
      setSubmittingGrant(false);
    }
  }

  async function handleRevokeGrant(grantId: string) {
    setError(null);
    setNotice(null);
    try {
      await revokeGrant(grantId);
      setNotice('Grant revoked.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke grant');
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createGroup({
        code: newGroupCode,
        name: newGroupName,
        description: newGroupDesc || undefined,
      });
      setNewGroupCode('');
      setNewGroupName('');
      setNewGroupDesc('');
      setNotice('Custom group created.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to create group');
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!memberAddGroupId || !memberAddUserId) return;
    setError(null);
    setNotice(null);
    try {
      await addGroupMember(memberAddGroupId, memberAddUserId);
      setNotice('Member added to group.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to add member');
    }
  }

  async function handleSubmitAccessRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqCollectionId || !reqReason.trim()) {
      setError('Select a collection and provide a business reason for your request.');
      return;
    }
    setSubmittingReq(true);
    setError(null);
    setNotice(null);
    try {
      const expiresAt = reqExpiresDate
        ? new Date(`${reqExpiresDate}T23:59:59Z`).toISOString()
        : null;
      await createAccessRequest({
        collectionId: reqCollectionId,
        permission: reqPermission,
        targetScope: reqScope,
        reason: reqReason.trim(),
        expiresAt,
      });
      setReqCollectionId('');
      setReqReason('');
      setReqExpiresDate('');
      setNotice('Access request submitted. The owning department head has been notified.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit access request');
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleDecideAccessRequest(requestId: string, decision: 'APPROVED' | 'DENIED') {
    setDecidingReqId(requestId);
    setError(null);
    setNotice(null);
    try {
      await decideAccessRequest(requestId, {
        decision,
        decisionNote: decisionNotes[requestId]?.trim() || undefined,
      });
      setDecisionNotes((prev) => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
      setNotice(
        decision === 'APPROVED'
          ? 'Access request approved and permission granted. The requesting head has been notified.'
          : 'Access request denied. The requesting head has been notified.'
      );
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to record decision');
    } finally {
      setDecidingReqId(null);
    }
  }

  async function handleRemoveMember(groupId: string, userId: string) {
    setError(null);
    setNotice(null);
    try {
      await removeGroupMember(groupId, userId);
      setNotice('Member removed from group.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove member');
    }
  }

  const surface = isDark
    ? 'border-[#262626] bg-[#141414] text-white'
    : 'border-[#ebebeb] bg-white text-[#222222]';
  const muted = isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]';
  const inputCls = isDark
    ? 'h-9 w-full rounded-lg border border-[#333333] bg-[#0e0e0e] px-3 text-sm text-white placeholder:text-[#71717a] focus:border-[#a1a1aa] focus:outline-none'
    : 'h-9 w-full rounded-lg border border-[#d4d4d4] bg-white px-3 text-sm text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827] focus:outline-none';
  const primaryBtn = isDark
    ? 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 text-sm font-medium text-[#0a0a0a] hover:bg-[#e4e4e7] disabled:opacity-50 cursor-pointer'
    : 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-sm font-medium text-white hover:bg-[#27272a] disabled:opacity-50 cursor-pointer';

  function permBadge(perm: AccessPermission) {
    if (perm === 'MANAGE') {
      return isDark
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
        : 'border-amber-300 bg-amber-50 text-amber-800';
    }
    if (perm === 'READ') {
      return isDark
        ? 'border-[#3f3f46] bg-[#222222] text-[#e4e4e7]'
        : 'border-[#d4d4d4] bg-[#f4f4f5] text-[#222222]';
    }
    return isDark
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }

  const principalOptions = useMemo(() => {
    if (grantPrincipalType === 'GROUP') {
      return groups.map((g) => ({ id: g.id, label: `${g.name} (${g.code})` }));
    }
    if (grantPrincipalType === 'USER') {
      return users.map((u) => ({ id: u.id, label: `${u.name} (${u.email})` }));
    }
    return clients.map((c) => ({ id: c.id, label: `${c.name} (${c.keyPrefix}...)` }));
  }, [grantPrincipalType, groups, users, clients]);

  return (
    <AppShell
      title="Access & Collections"
      description="Deny-by-default collection permissions (Submit, Read, Manage). System administrators manage configuration and require an explicit audited grant to read document content."
    >
      <div className="space-y-6">
        {error && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              isDark
                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                : 'border-red-300 bg-red-50 text-red-800'
            }`}
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              isDark
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border-emerald-300 bg-emerald-50 text-emerald-800'
            }`}
          >
            {notice}
          </div>
        )}

        {/* Clean segmented tabs */}
        <div
          className={`inline-flex rounded-lg border p-1 ${
            isDark ? 'border-[#262626] bg-[#0e0e0e]' : 'border-[#ebebeb] bg-[#f4f4f5]'
          }`}
        >
          {(
            [
              { key: 'collections' as const, label: 'Collections', icon: FolderSimple, badge: 0 },
              ...(isHead || isAdmin
                ? [{ key: 'requests' as const, label: 'Access Requests', icon: PaperPlaneTilt, badge: pendingIncomingCount }]
                : []),
              { key: 'grants' as const, label: 'Grants', icon: Key, badge: 0 },
              ...(isAdmin ? [{ key: 'groups' as const, label: 'Groups', icon: UsersThree, badge: 0 }] : []),
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSearchParams(item.key === 'collections' ? {} : { tab: item.key }, { replace: true });
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-[#262626] text-white'
                      : 'bg-white text-[#111827] shadow-xs'
                    : muted
                }`}
              >
                <Icon size={15} />
                {item.label}
                {item.badge > 0 && (
                  <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className={`rounded-xl border p-8 text-sm ${surface} ${muted}`}>
            Loading access policy data...
          </div>
        ) : (
          <>
            {tab === 'collections' && (
              <div className="space-y-6">
                <div className={`overflow-x-auto rounded-xl border ${surface}`}>
                  <table className="w-full text-left text-sm">
                    <thead
                      className={`border-b text-xs uppercase tracking-wide ${
                        isDark ? 'border-[#262626] text-[#a1a1aa]' : 'border-[#ebebeb] text-[#6a6a6a]'
                      }`}
                    >
                      <tr>
                        <th className="px-4 py-3 font-medium">Collection</th>
                        <th className="px-4 py-3 font-medium">Owner Dept</th>
                        <th className="px-4 py-3 font-medium">Subject Can View</th>
                        <th className="px-4 py-3 font-medium">Your Effective Access</th>
                      </tr>
                    </thead>
                    <tbody className={isDark ? 'divide-y divide-[#262626]' : 'divide-y divide-[#f1f1f1]'}>
                      {collections.map((col) => {
                        const canEditCol = isAdmin || col.callerPermissions.includes('MANAGE');
                        return (
                          <tr key={col.id}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{col.name}</span>
                                <span className={`font-mono text-xs ${muted}`}>{col.code}</span>
                                {col.sandbox && (
                                  <span className="rounded border border-slate-400/40 px-1.5 py-0.5 text-[11px]">
                                    Sandbox
                                  </span>
                                )}
                              </div>
                              {col.description && (
                                <p className={`mt-0.5 text-xs ${muted}`}>{col.description}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">{col.ownerDepartmentName ?? '-'}</td>
                            <td className="px-4 py-3">
                              {canEditCol ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSubjectView(col)}
                                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                    col.subjectCanView
                                      ? isDark
                                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                        : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                      : isDark
                                      ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]'
                                      : 'border-[#d4d4d4] text-[#595959]'
                                  }`}
                                >
                                  {col.subjectCanView ? <Check size={12} /> : <LockSimple size={12} />}
                                  {col.subjectCanView ? 'Enabled' : 'Disabled'}
                                </button>
                              ) : (
                                <span className={`text-xs ${muted}`}>
                                  {col.subjectCanView ? 'Enabled' : 'Disabled'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {col.callerPermissions.length === 0 ? (
                                <span className={`text-xs ${muted}`}>No access (denied)</span>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {col.callerPermissions.map((p) => (
                                    <span
                                      key={p}
                                      className={`rounded border px-2 py-0.5 text-xs font-medium ${permBadge(p)}`}
                                    >
                                      {p}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {isAdmin && (
                  <form
                    onSubmit={handleCreateCollection}
                    className={`rounded-xl border p-5 space-y-4 ${surface}`}
                  >
                    <div>
                      <h2 className="text-base font-semibold">Create collection</h2>
                      <p className={`text-xs ${muted}`}>
                        New collections start deny-by-default until grants are assigned.
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium">Code</label>
                        <input
                          required
                          value={newColCode}
                          onChange={(e) => setNewColCode(e.target.value)}
                          placeholder="SAFETY_AUDITS"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">Display name</label>
                        <input
                          required
                          value={newColName}
                          onChange={(e) => setNewColName(e.target.value)}
                          placeholder="Safety Audits"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">Owner department</label>
                        <select
                          value={newColDept}
                          onChange={(e) => setNewColDept(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Select department</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.code}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium">Description</label>
                        <input
                          value={newColDesc}
                          onChange={(e) => setNewColDesc(e.target.value)}
                          placeholder="Purpose and document types stored here"
                          className={inputCls}
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newColSubjectView}
                          onChange={(e) => setNewColSubjectView(e.target.checked)}
                        />
                        Allow subject employee to view own file
                      </label>
                    </div>
                    <button type="submit" className={primaryBtn}>
                      <Plus size={15} />
                      Add collection
                    </button>
                  </form>
                )}
              </div>
            )}

            {tab === 'requests' && (isHead || isAdmin) && (
              <div className="space-y-6">
                {isHead && requestableCollections.length > 0 && (
                  <form
                    onSubmit={handleSubmitAccessRequest}
                    className={`rounded-xl border p-5 space-y-4 ${surface}`}
                  >
                    <div>
                      <h2 className="text-base font-semibold">Request access from another department</h2>
                      <p className={`mt-0.5 text-xs ${muted}`}>
                        Submit a permission request to the owning department head. They will receive a targeted browser notification and can approve or deny it.
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label htmlFor="req-collection" className="mb-1 block text-xs font-medium">
                          Target collection
                        </label>
                        <select
                          id="req-collection"
                          required
                          value={reqCollectionId}
                          onChange={(e) => setReqCollectionId(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Select collection</option>
                          {requestableCollections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.ownerDepartmentName || c.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="req-perm" className="mb-1 block text-xs font-medium">
                          Permission
                        </label>
                        <select
                          id="req-perm"
                          value={reqPermission}
                          onChange={(e) => setReqPermission(e.target.value as 'READ' | 'SUBMIT')}
                          className={inputCls}
                        >
                          <option value="READ">READ (view, search, download)</option>
                          <option value="SUBMIT">SUBMIT (upload and see own)</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="req-scope" className="mb-1 block text-xs font-medium">
                          Applies to
                        </label>
                        <select
                          id="req-scope"
                          value={reqScope}
                          onChange={(e) => setReqScope(e.target.value as AccessRequestScope)}
                          className={inputCls}
                        >
                          <option value="DEPARTMENT">My whole department</option>
                          <option value="SELF">Just me</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="req-expires" className="mb-1 block text-xs font-medium">
                          End date (optional)
                        </label>
                        <input
                          id="req-expires"
                          type="date"
                          value={reqExpiresDate}
                          onChange={(e) => setReqExpiresDate(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="req-reason" className="mb-1 block text-xs font-medium">
                        Business reason
                      </label>
                      <input
                        id="req-reason"
                        required
                        value={reqReason}
                        onChange={(e) => setReqReason(e.target.value)}
                        placeholder="e.g. Need Q4 supplier invoices to reconcile project material costs"
                        className={inputCls}
                      />
                    </div>

                    <button type="submit" disabled={submittingReq} className={primaryBtn}>
                      <PaperPlaneTilt size={15} />
                      {submittingReq ? 'Sending request...' : 'Submit access request'}
                    </button>
                  </form>
                )}

                <div className={`rounded-xl border ${surface}`}>
                  <div
                    className={`flex items-center justify-between border-b px-4 py-3 ${
                      isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
                    }`}
                  >
                    <span className="text-sm font-semibold">
                      Incoming and outgoing access requests ({accessRequests.length})
                    </span>
                  </div>

                  {accessRequests.length === 0 ? (
                    <p className={`p-6 text-sm ${muted}`}>
                      No cross-department access requests yet.
                    </p>
                  ) : (
                    <div className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                      {accessRequests.map((req) => (
                        <div key={req.id} className="p-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold">{req.collectionName}</span>
                                <span className={`rounded border px-2 py-0.5 text-xs font-medium ${permBadge(req.permission)}`}>
                                  {req.permission}
                                </span>
                                <span
                                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                    isDark
                                      ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]'
                                      : 'border-[#e5e7eb] bg-[#faf9f7] text-[#484848]'
                                  }`}
                                >
                                  {req.targetScope === 'DEPARTMENT' ? 'Whole department' : 'Head only'}
                                </span>
                                <span
                                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                                    req.status === 'APPROVED'
                                      ? isDark
                                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                      : req.status === 'DENIED'
                                      ? isDark
                                        ? 'border-red-500/40 bg-red-500/15 text-red-300'
                                        : 'border-red-200 bg-red-50 text-red-700'
                                      : isDark
                                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                      : 'border-amber-200 bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {req.status}
                                </span>
                              </div>
                              <p className={`text-xs ${muted}`}>
                                Requested by <strong className={isDark ? 'text-white' : 'text-[#222222]'}>{req.requesterName}</strong>
                                {req.requesterDepartmentName ? ` (${req.requesterDepartmentName})` : ''} on {formatDateTime(req.createdAt)}
                                {req.expiresAt ? ` - Until ${formatDateTime(req.expiresAt)}` : ''}
                              </p>
                              <p className="text-sm">{req.reason}</p>
                              {req.decidedByName && (
                                <p className={`text-xs ${muted}`}>
                                  {req.status === 'APPROVED' ? 'Approved' : 'Denied'} by {req.decidedByName} on {formatDateTime(req.decidedAt)}
                                  {req.decisionNote ? ` - "${req.decisionNote}"` : ''}
                                </p>
                              )}
                            </div>

                            {req.callerCanDecide && (
                              <div className="flex flex-col gap-2 sm:items-end">
                                <input
                                  type="text"
                                  value={decisionNotes[req.id] ?? ''}
                                  onChange={(e) =>
                                    setDecisionNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                                  }
                                  placeholder="Optional review note..."
                                  className={`${inputCls} sm:w-64`}
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={decidingReqId === req.id}
                                    onClick={() => void handleDecideAccessRequest(req.id, 'APPROVED')}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
                                  >
                                    <Check size={13} weight="bold" />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={decidingReqId === req.id}
                                    onClick={() => void handleDecideAccessRequest(req.id, 'DENIED')}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                                  >
                                    <X size={13} weight="bold" />
                                    Deny
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'grants' && (
              <div className="space-y-6">
                {managedCollections.length > 0 && (
                  <form
                    onSubmit={handleCreateGrant}
                    className={`rounded-xl border p-5 space-y-4 ${surface}`}
                  >
                    <div>
                      <h2 className="text-base font-semibold">Assign access grant</h2>
                      <p className={`text-xs ${muted}`}>
                        Grant SUBMIT, READ, or MANAGE on a collection. Optional end dates expire access automatically.
                        {isAdmin ? ' Admin self-grants are recorded in the audit log.' : ''}
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium">Collection</label>
                        <select
                          required
                          value={grantCollectionId}
                          onChange={(e) => setGrantCollectionId(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Select collection</option>
                          {managedCollections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium">Principal type</label>
                        <select
                          value={grantPrincipalType}
                          onChange={(e) => {
                            setGrantPrincipalType(e.target.value as PrincipalType);
                            setGrantPrincipalId('');
                          }}
                          className={inputCls}
                        >
                          <option value="GROUP">Group</option>
                          {canSeeUsers && <option value="USER">User</option>}
                          {isAdmin && <option value="API_CLIENT">API Client</option>}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium">Principal</label>
                        <select
                          required
                          value={grantPrincipalId}
                          onChange={(e) => setGrantPrincipalId(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Select principal</option>
                          {principalOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium">Permission</label>
                        <select
                          value={grantPermission}
                          onChange={(e) => setGrantPermission(e.target.value as AccessPermission)}
                          className={inputCls}
                        >
                          <option value="SUBMIT">SUBMIT (upload & see own)</option>
                          <option value="READ">READ (view, search, download)</option>
                          <option value="MANAGE">MANAGE (read, edit, move, grants)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium">End date (optional)</label>
                        <input
                          type="date"
                          value={grantExpiresDate}
                          onChange={(e) => setGrantExpiresDate(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium">Reason (optional)</label>
                        <input
                          value={grantReason}
                          onChange={(e) => setGrantReason(e.target.value)}
                          placeholder="e.g. Temporary Q4 audit review"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <button type="submit" disabled={submittingGrant} className={primaryBtn}>
                      <Plus size={15} />
                      {submittingGrant ? 'Saving...' : 'Grant access'}
                    </button>
                  </form>
                )}

                <div className={`rounded-xl border ${surface}`}>
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 ${
                      isDark ? 'border-[#262626]' : 'border-[#ebebeb]'
                    }`}
                  >
                    <span className="text-sm font-semibold">
                      Active grants ({filteredGrants.length})
                    </span>
                    <select
                      value={grantCollectionFilter}
                      onChange={(e) => setGrantCollectionFilter(e.target.value)}
                      className={`h-8 rounded-lg border px-2.5 text-xs ${
                        isDark
                          ? 'border-[#333333] bg-[#0e0e0e] text-white'
                          : 'border-[#d4d4d4] bg-white text-[#222222]'
                      }`}
                    >
                      <option value="">All collections</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredGrants.length === 0 ? (
                    <p className={`p-6 text-sm ${muted}`}>
                      No grants visible for your managed collections.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead
                          className={`border-b text-xs uppercase tracking-wide ${
                            isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
                          }`}
                        >
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Collection</th>
                            <th className="px-4 py-2.5 font-medium">Principal</th>
                            <th className="px-4 py-2.5 font-medium">Level</th>
                            <th className="px-4 py-2.5 font-medium">Expires</th>
                            <th className="px-4 py-2.5 font-medium">Reason</th>
                            <th className="px-4 py-2.5 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className={isDark ? 'divide-y divide-[#262626]' : 'divide-y divide-[#f1f1f1]'}>
                          {filteredGrants.map((g) => (
                            <tr key={g.id}>
                              <td className="px-4 py-2.5 font-medium">{g.collectionName}</td>
                              <td className="px-4 py-2.5">
                                <span className={`mr-1.5 font-mono text-[11px] ${muted}`}>
                                  [{g.principalType}]
                                </span>
                                {g.principalLabel}
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={`rounded border px-2 py-0.5 text-xs font-medium ${permBadge(
                                    g.permission
                                  )}`}
                                >
                                  {g.permission}
                                </span>
                              </td>
                              <td className={`px-4 py-2.5 text-xs ${muted}`}>
                                {g.expiresAt ? formatDateTime(g.expiresAt) : 'No end date'}
                              </td>
                              <td className={`px-4 py-2.5 text-xs ${muted}`}>{g.reason ?? '-'}</td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRevokeGrant(g.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-red-300/60 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash size={13} />
                                  Revoke
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'groups' && (
              <div className="space-y-6">
                {isAdmin && (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <form
                      onSubmit={handleCreateGroup}
                      className={`rounded-xl border p-5 space-y-3 ${surface}`}
                    >
                      <h2 className="text-base font-semibold">Create custom group</h2>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          required
                          value={newGroupCode}
                          onChange={(e) => setNewGroupCode(e.target.value)}
                          placeholder="AUDIT_TEAM"
                          className={inputCls}
                        />
                        <input
                          required
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          placeholder="Internal Audit Team"
                          className={inputCls}
                        />
                      </div>
                      <input
                        value={newGroupDesc}
                        onChange={(e) => setNewGroupDesc(e.target.value)}
                        placeholder="Description"
                        className={inputCls}
                      />
                      <button type="submit" className={primaryBtn}>
                        <Plus size={15} />
                        Create group
                      </button>
                    </form>

                    <form
                      onSubmit={handleAddMember}
                      className={`rounded-xl border p-5 space-y-3 ${surface}`}
                    >
                      <h2 className="text-base font-semibold">Add user to group</h2>
                      <p className={`text-xs ${muted}`}>
                        Department and position groups update automatically when a user moves departments.
                      </p>
                      <select
                        required
                        value={memberAddGroupId}
                        onChange={(e) => setMemberAddGroupId(e.target.value)}
                        className={inputCls}
                      >
                        <option value="">Select group</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                      <select
                        required
                        value={memberAddUserId}
                        onChange={(e) => setMemberAddUserId(e.target.value)}
                        className={inputCls}
                      >
                        <option value="">Select user</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.email})
                          </option>
                        ))}
                      </select>
                      <button type="submit" className={primaryBtn}>
                        Add member
                      </button>
                    </form>
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {groups.map((g) => (
                    <div key={g.id} className={`rounded-xl border p-4 ${surface}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-sm">{g.name}</h3>
                          <p className={`font-mono text-xs ${muted}`}>{g.code}</p>
                        </div>
                        <span className={`text-xs font-medium ${muted}`}>
                          {g.memberCount} member{g.memberCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      {g.defaultPosition && (
                        <p className={`mt-1 text-xs ${muted}`}>
                          Auto-assigned: {g.departmentName} ({g.defaultPosition})
                        </p>
                      )}
                      {g.members.length > 0 && (
                        <ul className="mt-3 space-y-1.5">
                          {g.members.map((m) => (
                            <li
                              key={m.userId}
                              className={`flex items-center justify-between text-xs ${muted}`}
                            >
                              <span>
                                <strong className={isDark ? 'text-white' : 'text-[#222222]'}>
                                  {m.name}
                                </strong>{' '}
                                ({m.email})
                                {m.automatic && <span className="ml-1.5 opacity-70">[auto]</span>}
                              </span>
                              {isAdmin && !m.automatic && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(g.id, m.userId)}
                                  className="text-red-500 hover:underline cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
