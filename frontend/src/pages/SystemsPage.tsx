import { useCallback, useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  Check,
  Code,
  Copy,
  Key,
  PlugsConnected,
  Plus,
  Prohibit,
  Trash,
  Users,
  X,
} from '@phosphor-icons/react';
import {
  activateSystemRegistration,
  createSystemRegistration,
  decideSystemRegistration,
  deleteDeveloperAccount,
  listApiClients,
  listCollections,
  listDeveloperAccounts,
  listNotificationDeliveries,
  listSystemRegistrations,
  revokeApiClient,
  rotateApiClientKey,
  type AccessPermission,
  type ApiClientSummary,
  type CollectionSummary,
  type DeveloperAccountSummary,
  type IssuedApiKeyResponse,
  type NotificationDelivery,
  type RegistrationSummary,
} from '../api/access';
import { listDepartments, type DepartmentSummary } from '../api/admin';
import { ApiError } from '../api/client';
import { formatDateTime } from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../theme/ThemeContext';

type TabKey = 'registrations' | 'register' | 'clients' | 'developers' | 'guide';

const PERMISSIONS: AccessPermission[] = ['SUBMIT', 'READ', 'MANAGE'];

export function SystemsPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const isAdmin = user?.role === 'ADMIN';

  const [tab, setTab] = useState<TabKey>('registrations');
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationSummary[]>([]);
  const [clients, setClients] = useState<ApiClientSummary[]>([]);
  const [developers, setDevelopers] = useState<DeveloperAccountSummary[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [issuedKey, setIssuedKey] = useState<IssuedApiKeyResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSetupUrl, setCopiedSetupUrl] = useState(false);

  // Registration form
  const [systemName, setSystemName] = useState('');
  const [owningDepartmentCode, setOwningDepartmentCode] = useState('');
  const [responsiblePersonName, setResponsiblePersonName] = useState(user?.name ?? '');
  const [responsiblePersonEmail, setResponsiblePersonEmail] = useState(user?.email ?? '');
  const [purpose, setPurpose] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [selectedGrants, setSelectedGrants] = useState<Record<string, boolean>>({});
  const [submittingReg, setSubmittingReg] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cols, depts, regs] = await Promise.all([
        listCollections(),
        listDepartments(),
        listSystemRegistrations(),
      ]);
      setCollections(cols);
      setDepartments(depts);
      setRegistrations(regs);

      if (isAdmin) {
        try {
          const [clientList, devList, deliveryList] = await Promise.all([
            listApiClients(),
            listDeveloperAccounts(),
            listNotificationDeliveries(),
          ]);
          setClients(clientList);
          setDevelopers(devList);
          setDeliveries(deliveryList);
        } catch {
          setClients([]);
          setDevelopers([]);
          setDeliveries([]);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load system onboarding data');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function toggleRequestedGrant(collectionCode: string, perm: AccessPermission) {
    const key = `${collectionCode}:${perm}`;
    setSelectedGrants((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSubmitRegistration(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingReg(true);
    setError(null);
    setNotice(null);
    try {
      const requestedGrants = Object.entries(selectedGrants)
        .filter(([, checked]) => checked)
        .map(([key]) => {
          const [collectionCode, permission] = key.split(':') as [string, AccessPermission];
          return { collectionCode, permission };
        });

      await createSystemRegistration({
        systemName,
        owningDepartmentCode,
        responsiblePersonName,
        responsiblePersonEmail,
        purpose,
        webhookUrl: webhookUrl.trim() || undefined,
        requestedGrants,
      });

      setSystemName('');
      setPurpose('');
      setWebhookUrl('');
      setSelectedGrants({});
      setNotice('System registration filed. Collection owners can now review and approve permissions.');
      setTab('registrations');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to file system registration');
    } finally {
      setSubmittingReg(false);
    }
  }

  async function handleDecideGrant(
    registrationId: string,
    requestGrantId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) {
    setError(null);
    setNotice(null);
    try {
      await decideSystemRegistration(registrationId, [{ requestGrantId, decision }]);
      setNotice(`Permission ${decision.toLowerCase()}.`);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to record decision');
    }
  }

  async function handleActivate(registrationId: string) {
    setError(null);
    setNotice(null);
    try {
      const issued = await activateSystemRegistration(registrationId, {
        expiresInDays: 90,
        includeSandbox: true,
      });
      setIssuedKey(issued);
      setCopiedKey(false);
      setCopiedSetupUrl(false);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to activate system');
    }
  }

  async function handleRotate(clientId: string) {
    setError(null);
    setNotice(null);
    try {
      const issued = await rotateApiClientKey(clientId, 90);
      setIssuedKey(issued);
      setCopiedKey(false);
      setCopiedSetupUrl(false);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to rotate key');
    }
  }

  async function handleRevoke(clientId: string) {
    setError(null);
    setNotice(null);
    try {
      await revokeApiClient(clientId);
      setNotice('API client revoked. All requests using its key will now return 401.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke API client');
    }
  }

  async function handleDeleteDeveloper(dev: DeveloperAccountSummary) {
    if (
      !window.confirm(
        `Delete developer account "${dev.name}" (${dev.email})? This immediately revokes all ${dev.totalSystemsCount} associated API client(s) and removes their portal access.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteDeveloperAccount(dev.id);
      setNotice(`Deleted developer account ${dev.email} and revoked all their API keys.`);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete developer account');
    }
  }

  async function copyIssuedKey() {
    if (!issuedKey) return;
    await navigator.clipboard.writeText(issuedKey.apiKey);
    setCopiedKey(true);
  }

  async function copyDeveloperSetupUrl() {
    if (!issuedKey?.developerSetupUrl) return;
    await navigator.clipboard.writeText(issuedKey.developerSetupUrl);
    setCopiedSetupUrl(true);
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

  const apiOrigin = window.location.origin.includes(':5173')
    ? 'http://localhost:8080'
    : window.location.origin;

  return (
    <AppShell
      title="Systems & API Keys"
      description="Onboard external company systems, review collection-owner approvals, issue expiring API keys, and integrate document scanning and text extraction."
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

        {/* One-time API key reveal banner */}
        {issuedKey && (
          <div
            className={`rounded-xl border p-5 space-y-3 ${
              isDark
                ? 'border-amber-500/50 bg-amber-950/30 text-amber-100'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">
                  API Key Issued for {issuedKey.client.name} (Shown Once)
                </h2>
                <p className="mt-0.5 text-xs opacity-85">{issuedKey.notice}</p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedKey(null)}
                className="rounded p-1 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss key"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code
                className={`flex-1 overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs ${
                  isDark
                    ? 'border-amber-500/30 bg-[#0e0e0e] text-amber-200'
                    : 'border-amber-200 bg-white text-slate-900'
                }`}
              >
                {issuedKey.apiKey}
              </code>
              <button type="button" onClick={copyIssuedKey} className={primaryBtn}>
                {copiedKey ? <Check size={14} /> : <Copy size={14} />}
                {copiedKey ? 'Copied' : 'Copy key'}
              </button>
            </div>
            {issuedKey.webhookSecret && (
              <div className="border-t border-amber-300/60 pt-3 space-y-2">
                <p className="text-xs font-semibold">Webhook signing secret (shown once)</p>
                <code
                  className={`block overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs ${
                    isDark
                      ? 'border-amber-500/30 bg-[#0e0e0e] text-amber-200'
                      : 'border-amber-200 bg-white text-[#222222]'
                  }`}
                >
                  {issuedKey.webhookSecret}
                </code>
                <p className="text-xs opacity-85">Store this secret securely; SDSS will not show it again.</p>
              </div>
            )}
            {issuedKey.developerSetupUrl && (
              <div className="border-t border-amber-300/60 pt-3 space-y-2">
                <p className="text-xs font-semibold">
                  Developer Portal Onboarding Link{' '}
                  {issuedKey.developerEmailStatus ? `(${issuedKey.developerEmailStatus})` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code
                    className={`flex-1 overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs ${
                      isDark
                        ? 'border-amber-500/30 bg-[#0e0e0e] text-amber-200'
                        : 'border-amber-200 bg-white text-slate-900'
                    }`}
                  >
                    {issuedKey.developerSetupUrl}
                  </code>
                  <button type="button" onClick={copyDeveloperSetupUrl} className={primaryBtn}>
                    {copiedSetupUrl ? <Check size={14} /> : <Copy size={14} />}
                    {copiedSetupUrl ? 'Copied link' : 'Copy portal link'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div
          className={`inline-flex flex-wrap rounded-lg border p-1 ${
            isDark ? 'border-[#262626] bg-[#0e0e0e]' : 'border-[#ebebeb] bg-[#f4f4f5]'
          }`}
        >
          {(
            [
              { key: 'registrations', label: 'Registrations & Approvals', icon: PlugsConnected },
              { key: 'register', label: 'Register a System', icon: Plus },
              ...(isAdmin
                ? [
                    { key: 'clients' as const, label: 'Active API Clients', icon: Key },
                    {
                      key: 'developers' as const,
                      label: `Developer Accounts (${developers.length})`,
                      icon: Users,
                    },
                  ]
                : []),
              { key: 'guide', label: 'Developer API Guide', icon: Code },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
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
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className={`rounded-xl border p-8 text-sm ${surface} ${muted}`}>
            Loading system registrations...
          </div>
        ) : (
          <>
            {tab === 'registrations' && (
              <div className="space-y-4">
                {registrations.length === 0 ? (
                  <div className={`rounded-xl border p-6 text-sm ${surface} ${muted}`}>
                    No system registrations yet. Use the "Register a System" tab to onboard an external integration.
                  </div>
                ) : (
                  registrations.map((reg) => (
                    <div key={reg.id} className={`rounded-xl border p-5 space-y-4 ${surface}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <h3 className="text-base font-semibold">{reg.systemName}</h3>
                            <span
                              className={`rounded border px-2 py-0.5 text-xs font-medium ${
                                reg.status === 'ACTIVATED'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : reg.status === 'REJECTED'
                                  ? 'border-red-300 bg-red-50 text-red-800'
                                  : isDark
                                  ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]'
                                  : 'border-[#d4d4d4] bg-[#f4f4f5] text-[#484848]'
                              }`}
                            >
                              {reg.status.replace('_', ' ')}
                            </span>
                          </div>
                          <p className={`mt-1 text-xs ${muted}`}>
                            Department: {reg.owningDepartmentName} · Owner: {reg.responsiblePersonName} (
                            {reg.responsiblePersonEmail}) · Filed {formatDateTime(reg.createdAt)}
                          </p>
                          <p className="mt-2 text-sm">{reg.purpose}</p>
                        </div>

                        {reg.callerCanActivate && (
                          <button
                            type="button"
                            onClick={() => handleActivate(reg.id)}
                            className={primaryBtn}
                          >
                            <Key size={14} />
                            Activate & Issue Key
                          </button>
                        )}
                      </div>

                      {reg.grants.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead
                              className={`border-b uppercase tracking-wide ${
                                isDark ? 'border-[#262626] text-[#a1a1aa]' : 'border-[#ebebeb] text-[#6a6a6a]'
                              }`}
                            >
                              <tr>
                                <th className="py-2 pr-4 font-medium">Collection</th>
                                <th className="py-2 pr-4 font-medium">Requested</th>
                                <th className="py-2 pr-4 font-medium">Decision</th>
                                <th className="py-2 text-right font-medium">Collection Owner Action</th>
                              </tr>
                            </thead>
                            <tbody className={isDark ? 'divide-y divide-[#262626]' : 'divide-y divide-[#f1f1f1]'}>
                              {reg.grants.map((g) => (
                                <tr key={g.id}>
                                  <td className="py-2.5 pr-4 font-medium">{g.collectionName}</td>
                                  <td className="py-2.5 pr-4 font-mono">{g.permission}</td>
                                  <td className="py-2.5 pr-4">
                                    <span>{g.decision}</span>
                                    {g.decidedByName && (
                                      <span className={`ml-1.5 ${muted}`}>by {g.decidedByName}</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 text-right">
                                    {g.callerCanDecide ? (
                                      <div className="inline-flex gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleDecideGrant(reg.id, g.id, 'APPROVED')}
                                          className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                                        >
                                          <Check size={12} />
                                          Approve
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDecideGrant(reg.id, g.id, 'REJECTED')}
                                          className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                                        >
                                          <X size={12} />
                                          Reject
                                        </button>
                                      </div>
                                    ) : (
                                      <span className={muted}>
                                        {reg.status === 'ACTIVATED'
                                          ? 'Activated'
                                          : 'Awaiting collection owner (MANAGE)'}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'register' && (
              <form
                onSubmit={handleSubmitRegistration}
                className={`rounded-xl border p-6 space-y-5 max-w-3xl ${surface}`}
              >
                <div>
                  <h2 className="text-base font-semibold">Register an external system</h2>
                  <p className={`mt-0.5 text-xs ${muted}`}>
                    Each collection owner approves or rejects their collection's permissions. Once activated by an administrator, the system receives a one-time expiring API key and Sandbox testing access.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">System name</label>
                    <input
                      required
                      value={systemName}
                      onChange={(e) => setSystemName(e.target.value)}
                      placeholder="e.g. Marketing CRM"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Owning department</label>
                    <select
                      required
                      value={owningDepartmentCode}
                      onChange={(e) => setOwningDepartmentCode(e.target.value)}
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
                  <div>
                    <label className="mb-1 block text-xs font-medium">Responsible person</label>
                    <input
                      required
                      value={responsiblePersonName}
                      onChange={(e) => setResponsiblePersonName(e.target.value)}
                      placeholder="Full name"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Responsible work email</label>
                    <input
                      required
                      type="email"
                      value={responsiblePersonEmail}
                      onChange={(e) => setResponsiblePersonEmail(e.target.value)}
                      placeholder="owner@company.local"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Purpose</label>
                  <textarea
                    required
                    rows={3}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Explain what documents this system submits, scans, or reads from SDSS."
                    className={`w-full rounded-lg border p-3 text-sm focus:outline-none ${
                      isDark
                        ? 'border-[#333333] bg-[#0e0e0e] text-white placeholder:text-[#71717a] focus:border-[#a1a1aa]'
                        : 'border-[#d4d4d4] bg-white text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827]'
                    }`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Webhook URL (optional, for Sprint 5 scan notifications)
                  </label>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://crm.company.local/webhooks/sdss"
                    className={inputCls}
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium">
                    Requested collections & permissions (Sandbox is granted automatically on activation)
                  </label>
                  <div
                    className={`divide-y rounded-lg border ${
                      isDark ? 'divide-[#262626] border-[#262626]' : 'divide-[#ebebeb] border-[#ebebeb]'
                    }`}
                  >
                    {collections
                      .filter((c) => !c.sandbox)
                      .map((col) => (
                        <div
                          key={col.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                        >
                          <div>
                            <span className="font-medium">{col.name}</span>
                            <span className={`ml-2 font-mono text-xs ${muted}`}>{col.code}</span>
                          </div>
                          <div className="flex items-center gap-4">
                            {PERMISSIONS.map((perm) => {
                              const k = `${col.code}:${perm}`;
                              return (
                                <label
                                  key={perm}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={Boolean(selectedGrants[k])}
                                    onChange={() => toggleRequestedGrant(col.code, perm)}
                                  />
                                  {perm}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                <button type="submit" disabled={submittingReg} className={primaryBtn}>
                  {submittingReg ? 'Submitting...' : 'Submit registration'}
                </button>
              </form>
            )}

            {tab === 'clients' && isAdmin && (
              <div className="space-y-4">
                <section className={`overflow-hidden rounded-xl border ${surface}`}>
                  <div className={`border-b px-5 py-4 ${isDark ? 'border-[#262626]' : 'border-[#ebebeb]'}`}>
                    <h2 className="text-sm font-semibold">Recent Deliveries</h2>
                  </div>
                  {deliveries.length === 0 ? (
                    <p className={`px-5 py-4 text-sm ${muted}`}>No notification deliveries yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className={isDark ? 'bg-[#1a1a1a] text-[#a1a1aa]' : 'bg-[#faf9f7] text-[#6a6a6a]'}>
                          <tr>{['Channel', 'Event', 'Target', 'Status', 'HTTP', 'Time'].map((heading) => <th key={heading} className="px-4 py-2.5 font-medium">{heading}</th>)}</tr>
                        </thead>
                        <tbody className={`divide-y ${isDark ? 'divide-[#262626]' : 'divide-[#f1f1f1]'}`}>
                          {deliveries.map((delivery) => (
                            <tr key={delivery.id}>
                              <td className="px-4 py-3">{delivery.channel}</td>
                              <td className="px-4 py-3">{delivery.eventType}</td>
                              <td className="max-w-56 truncate px-4 py-3" title={delivery.target}>{delivery.target}</td>
                              <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 ${delivery.status === 'SENT' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{delivery.status}</span></td>
                              <td className="px-4 py-3">{delivery.httpStatus ?? '-'}</td>
                              <td className="whitespace-nowrap px-4 py-3">{formatDateTime(delivery.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                {clients.length === 0 ? (
                  <div className={`rounded-xl border p-6 text-sm ${surface} ${muted}`}>
                    No active API clients yet. Approve and activate a system registration first.
                  </div>
                ) : (
                  clients.map((client) => (
                    <div key={client.id} className={`rounded-xl border p-5 space-y-3 ${surface}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-semibold">{client.name}</h3>
                            <span
                              className={`rounded border px-2 py-0.5 text-xs font-medium ${
                                client.status === 'REVOKED' || client.expired
                                  ? 'border-red-300 bg-red-50 text-red-700'
                                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {client.status === 'REVOKED'
                                ? 'REVOKED'
                                : client.expired
                                ? 'EXPIRED'
                                : 'ACTIVE'}
                            </span>
                          </div>
                          <p className={`mt-1 text-xs ${muted}`}>
                            Key prefix: <span className="font-mono">{client.keyPrefix}...</span> · Dept:{' '}
                            {client.owningDepartmentName} · Owner: {client.responsiblePersonEmail}
                          </p>
                          <p className={`mt-0.5 text-xs ${muted}`}>
                            Expires: {formatDateTime(client.expiresAt)} · Last used:{' '}
                            {formatDateTime(client.lastUsedAt)}
                          </p>
                        </div>

                        {client.status === 'ACTIVE' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRotate(client.id)}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                                isDark
                                  ? 'border-[#333333] bg-[#1c1c1c] text-white hover:bg-[#262626]'
                                  : 'border-[#d4d4d4] text-[#222222] hover:bg-[#faf9f7]'
                              }`}
                            >
                              <ArrowsClockwise size={13} />
                              Rotate key
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevoke(client.id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              <Prohibit size={13} />
                              Revoke
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {client.grants.map((g) => (
                          <span
                            key={g.grantId}
                            className={`rounded border px-2 py-0.5 text-xs ${
                              isDark
                                ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]'
                                : 'border-[#ebebeb] bg-[#faf9f7] text-[#484848]'
                            }`}
                          >
                            {g.collectionCode}: <strong>{g.permission}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'developers' && isAdmin && (
              <div className={`overflow-x-auto rounded-xl border ${surface}`}>
                {developers.length === 0 ? (
                  <p className={`p-6 text-sm ${muted}`}>
                    No external developer accounts yet. External developers can apply at{' '}
                    <code>/developers</code> or are provisioned automatically when you activate a system registration.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead
                      className={`border-b text-xs uppercase tracking-wide ${
                        isDark ? 'border-[#262626] text-[#a1a1aa]' : 'border-[#ebebeb] text-[#6a6a6a]'
                      }`}
                    >
                      <tr>
                        <th className="px-4 py-3 font-medium">Developer / Organization</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Systems</th>
                        <th className="px-4 py-3 font-medium">Created</th>
                        <th className="px-4 py-3 text-right font-medium">Offboard</th>
                      </tr>
                    </thead>
                    <tbody className={isDark ? 'divide-y divide-[#262626]' : 'divide-y divide-[#f1f1f1]'}>
                      {developers.map((dev) => (
                        <tr key={dev.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium">{dev.name}</p>
                            <p className={`text-xs ${muted}`}>
                              {dev.email} · {dev.organizationName || 'Individual Developer'}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded border border-slate-300/60 px-2 py-0.5 text-xs font-medium">
                              {dev.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {dev.activeSystemsCount} active / {dev.totalSystemsCount} total
                          </td>
                          <td className={`px-4 py-3 text-xs ${muted}`}>
                            {formatDateTime(dev.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteDeveloper(dev)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash size={13} />
                              Delete account
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {tab === 'guide' && (
              <div className={`rounded-xl border p-6 space-y-5 max-w-4xl ${surface}`}>
                <div>
                  <h2 className="text-base font-semibold">Developer API Integration Guide</h2>
                  <p className={`mt-1 text-sm ${muted}`}>
                    Registered systems authenticate with <code>X-API-Key</code>. Every call is evaluated by{' '}
                    <code>AccessPolicy</code> and recorded in the audit log. Test in <code>SANDBOX</code>{' '}
                    first, then submit to approved collections.
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <p className="mb-1.5 font-semibold text-sm">1. Check your effective collection grants</p>
                    <pre
                      className={`overflow-x-auto rounded-lg border p-3 font-mono ${
                        isDark ? 'border-[#262626] bg-[#0e0e0e] text-[#e4e4e7]' : 'border-[#ebebeb] bg-[#faf9f7] text-[#222222]'
                      }`}
                    >{`curl -s "${apiOrigin}/api/v1/grants/me" \\
  -H "X-API-Key: sdss_live_YOUR_KEY"`}</pre>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold text-sm">
                      2. Submit a document for ClamAV scanning & Tika/Tesseract text extraction
                    </p>
                    <pre
                      className={`overflow-x-auto rounded-lg border p-3 font-mono ${
                        isDark ? 'border-[#262626] bg-[#0e0e0e] text-[#e4e4e7]' : 'border-[#ebebeb] bg-[#faf9f7] text-[#222222]'
                      }`}
                    >{`curl -s -X POST "${apiOrigin}/api/v1/documents" \\
  -H "X-API-Key: sdss_live_YOUR_KEY" \\
  -F "file=@contract.pdf" \\
  -F "collectionCode=CLIENT_CONTRACTS" \\
  -F "title=Acme Tower Signed Contract" \\
  -F "documentType=CONTRACT" \\
  -F "externalReference=DEAL-2026-041"`}</pre>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold text-sm">
                      3. Retrieve extracted text for downstream indexing or verification
                    </p>
                    <pre
                      className={`overflow-x-auto rounded-lg border p-3 font-mono ${
                        isDark ? 'border-[#262626] bg-[#0e0e0e] text-[#e4e4e7]' : 'border-[#ebebeb] bg-[#faf9f7] text-[#222222]'
                      }`}
                    >{`curl -s "${apiOrigin}/api/v1/documents/{documentId}/text" \\
  -H "X-API-Key: sdss_live_YOUR_KEY"`}</pre>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold text-sm">
                      4. Search by deal/invoice number and act on behalf of a staff user (narrowing overlap)
                    </p>
                    <pre
                      className={`overflow-x-auto rounded-lg border p-3 font-mono ${
                        isDark ? 'border-[#262626] bg-[#0e0e0e] text-[#e4e4e7]' : 'border-[#ebebeb] bg-[#faf9f7] text-[#222222]'
                      }`}
                    >{`curl -s "${apiOrigin}/api/v1/documents?externalReference=DEAL-2026-041" \\
  -H "X-API-Key: sdss_live_YOUR_KEY" \\
  -H "X-On-Behalf-Of: finance.officer@company.local"`}</pre>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
