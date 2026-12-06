import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowsClockwise,
  Check,
  Code,
  Copy,
  Key,
  PlugsConnected,
  Plus,
  Prohibit,
  ShieldCheck,
  SignOut,
  X,
} from '@phosphor-icons/react';
import {
  getPublicDeveloperOptions,
  listMyDeveloperClients,
  listMyWebhookDeliveries,
  listMyDeveloperRegistrations,
  registerAdditionalDeveloperSystem,
  revokeMyDeveloperClient,
  rotateMyDeveloperClientKey,
  type AccessPermission,
  type ApiClientSummary,
  type DeveloperPublicOptions,
  type IssuedApiKeyResponse,
  type NotificationDelivery,
  type RegistrationSummary,
} from '../api/access';
import { ApiError } from '../api/client';
import { formatDateTime } from '../api/documents';
import { useAuth } from '../auth/AuthContext';

type TabKey = 'clients' | 'apply' | 'guide';

const PERMISSIONS: AccessPermission[] = ['SUBMIT', 'READ'];

export function DeveloperPortalPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>('clients');
  const [clients, setClients] = useState<ApiClientSummary[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationSummary[]>([]);
  const [options, setOptions] = useState<DeveloperPublicOptions | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [issuedKey, setIssuedKey] = useState<IssuedApiKeyResponse | null>(null);
  const [copied, setCopied] = useState(false);

  // Additional system registration form
  const [systemName, setSystemName] = useState('');
  const [owningDepartmentCode, setOwningDepartmentCode] = useState('');
  const [purpose, setPurpose] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [selectedGrants, setSelectedGrants] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [myClients, myRegs, pubOpts, myDeliveries] = await Promise.all([
        listMyDeveloperClients(),
        listMyDeveloperRegistrations(),
        getPublicDeveloperOptions(),
        listMyWebhookDeliveries(),
      ]);
      setClients(myClients);
      setRegistrations(myRegs);
      setOptions(pubOpts);
      setDeliveries(myDeliveries);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your developer workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  async function handleRotate(clientId: string) {
    setError(null);
    setNotice(null);
    try {
      const res = await rotateMyDeveloperClientKey(clientId, 90);
      setIssuedKey(res);
      setCopied(false);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to rotate API key');
    }
  }

  async function handleRevoke(clientId: string, name: string) {
    if (!window.confirm(`Revoke API key for "${name}"? All requests using this key will immediately fail with 401.`)) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await revokeMyDeveloperClient(clientId);
      setNotice(`Revoked API key for ${name}.`);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke API key');
    }
  }

  function toggleGrant(collectionCode: string, perm: AccessPermission) {
    const key = `${collectionCode}:${perm}`;
    setSelectedGrants((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleApplyAdditional(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const requestedGrants = Object.entries(selectedGrants)
        .filter(([, checked]) => checked)
        .map(([key]) => {
          const [collectionCode, permission] = key.split(':') as [string, AccessPermission];
          return { collectionCode, permission };
        });

      await registerAdditionalDeveloperSystem({
        systemName,
        owningDepartmentCode,
        purpose,
        webhookUrl: webhookUrl.trim() || undefined,
        requestedGrants,
      });

      setSystemName('');
      setPurpose('');
      setWebhookUrl('');
      setSelectedGrants({});
      setNotice('New system application submitted for collection-owner review and administrator activation.');
      setTab('clients');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to register additional system');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyKey() {
    if (!issuedKey) return;
    await navigator.clipboard.writeText(issuedKey.apiKey);
    setCopied(true);
  }

  const apiOrigin = window.location.origin.includes(':5173')
    ? 'http://localhost:8080'
    : window.location.origin;

  return (
    <div className="min-h-[100dvh] bg-[#fafafa] text-[#0f172a]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck size={17} weight="bold" />
            </span>
            <div>
              <span className="block text-sm font-semibold leading-none">SDSS Developer Portal</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                {user?.organizationName || 'External Developer'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <SignOut size={14} />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Manage Your Systems & API Keys
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Rotate or revoke keys for your active integrations, track pending approvals, or apply for additional systems under your developer account.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {issuedKey && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3 text-amber-950">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">
                  New API Key for {issuedKey.client.name} (Shown Once)
                </h2>
                <p className="mt-0.5 text-xs opacity-85">{issuedKey.notice}</p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedKey(null)}
                className="rounded p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-slate-900">
                {issuedKey.apiKey}
              </code>
              <button
                type="button"
                onClick={handleCopyKey}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy key'}
              </button>
            </div>
            {issuedKey.webhookSecret && (
              <div className="border-t border-amber-300 pt-3 space-y-2">
                <p className="text-xs font-semibold">Webhook signing secret (shown once)</p>
                <code className="block overflow-x-auto rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-slate-900">
                  {issuedKey.webhookSecret}
                </code>
                <p className="text-xs">Store this secret securely; SDSS will not show it again.</p>
              </div>
            )}
          </div>
        )}

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1">
          {(
            [
              { key: 'clients', label: `My Systems (${clients.length})`, icon: Key },
              { key: 'apply', label: 'Apply for Another System', icon: Plus },
              { key: 'guide', label: 'API Integration Guide', icon: Code },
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
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon size={15} />
                {item.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading your systems...
          </div>
        ) : (
          <>
            {tab === 'clients' && (
              <div className="space-y-6">
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Activated API Clients
                  </h2>
                  {clients.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                      No activated API keys yet. Once your registration is approved and activated, your systems will appear here.
                    </div>
                  ) : (
                    clients.map((client) => (
                      <div
                        key={client.id}
                        className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-semibold text-slate-900">{client.name}</h3>
                              <span
                                className={`rounded border px-2 py-0.5 text-xs font-medium ${
                                  client.status === 'REVOKED' || client.expired
                                    ? 'border-red-200 bg-red-50 text-red-700'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                {client.status === 'REVOKED'
                                  ? 'REVOKED'
                                  : client.expired
                                  ? 'EXPIRED'
                                  : 'ACTIVE'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                              Key prefix: <span className="font-mono">{client.keyPrefix}...</span> · Target department:{' '}
                              {client.owningDepartmentName}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Expires: {formatDateTime(client.expiresAt)} · Last used:{' '}
                              {formatDateTime(client.lastUsedAt)}
                            </p>
                          </div>

                          {client.status === 'ACTIVE' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleRotate(client.id)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                              >
                                <ArrowsClockwise size={13} />
                                Rotate key
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRevoke(client.id, client.name)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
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
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                            >
                              {g.collectionCode}: <strong>{g.permission}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="text-sm font-semibold text-slate-900">Webhook Deliveries</h2>
                  </div>
                  {deliveries.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-slate-600">No webhook deliveries for your systems yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500"><tr>
                          {['System', 'Event', 'Status', 'HTTP', 'Time'].map((heading) => <th key={heading} className="px-4 py-2.5 font-medium">{heading}</th>)}
                        </tr></thead>
                        <tbody className="divide-y divide-slate-100">{deliveries.map((delivery) => (
                          <tr key={delivery.id}>
                            <td className="px-4 py-3">{clients.find((client) => client.id === delivery.apiClientId)?.name ?? 'System'}</td>
                            <td className="px-4 py-3">{delivery.eventType}</td>
                            <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 ${delivery.status === 'SENT' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{delivery.status}</span></td>
                            <td className="px-4 py-3">{delivery.httpStatus ?? '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3">{formatDateTime(delivery.createdAt)}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="space-y-3">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    System Applications & Approval Status
                  </h2>
                  {registrations.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                      No pending system registrations.
                    </div>
                  ) : (
                    registrations.map((reg) => (
                      <div
                        key={reg.id}
                        className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <PlugsConnected size={16} className="text-slate-500" />
                            <h3 className="text-sm font-semibold text-slate-900">{reg.systemName}</h3>
                            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {reg.status.replace('_', ' ')}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500">
                            Filed {formatDateTime(reg.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{reg.purpose}</p>
                        {reg.grants.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {reg.grants.map((g) => (
                              <span
                                key={g.id}
                                className={`rounded border px-2 py-0.5 text-xs ${
                                  g.decision === 'APPROVED'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : g.decision === 'REJECTED'
                                    ? 'border-red-200 bg-red-50 text-red-700'
                                    : 'border-slate-200 bg-slate-50 text-slate-600'
                                }`}
                              >
                                {g.collectionCode} ({g.permission}): {g.decision}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </section>
              </div>
            )}

            {tab === 'apply' && (
              <form
                onSubmit={handleApplyAdditional}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-3xl"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Register an Additional System
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    One developer or company account can manage multiple isolated systems with separate API keys and collection grants.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">System name</label>
                    <input
                      required
                      value={systemName}
                      onChange={(e) => setSystemName(e.target.value)}
                      placeholder="e.g. Procurement Invoice Sync"
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Target department
                    </label>
                    <select
                      required
                      value={owningDepartmentCode}
                      onChange={(e) => setOwningDepartmentCode(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-slate-500 focus:outline-none"
                    >
                      <option value="">Select department</option>
                      {(options?.departments ?? []).map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Purpose</label>
                  <textarea
                    required
                    rows={3}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="What documents will this system scan, extract text from, or verify?"
                    className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-slate-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Webhook URL (optional)
                  </label>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://api.yourapp.com/webhooks/sdss"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Requested collections & permissions (Sandbox included on activation)
                  </label>
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {(options?.collections ?? []).map((col) => (
                      <div
                        key={col.code}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                      >
                        <span className="font-medium text-slate-900">{col.name}</span>
                        <div className="flex items-center gap-4">
                          {PERMISSIONS.map((perm) => {
                            const key = `${col.code}:${perm}`;
                            return (
                              <label
                                key={perm}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(selectedGrants[key])}
                                  onChange={() => toggleGrant(col.code, perm)}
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

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit system application'}
                </button>
              </form>
            )}

            {tab === 'guide' && (
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-4xl">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">SDSS REST API Quickstart</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Authenticate every request with your <code>X-API-Key</code> header. Test against{' '}
                    <code>SANDBOX</code> first, then use your approved collections.
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <p className="mb-1.5 font-semibold text-sm text-slate-900">
                      1. Verify your active grants
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono">{`curl -s "${apiOrigin}/api/v1/grants/me" \\
  -H "X-API-Key: sdss_live_YOUR_KEY"`}</pre>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold text-sm text-slate-900">
                      2. Upload a file for ClamAV malware scan & Tika/Tesseract text extraction
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono">{`curl -s -X POST "${apiOrigin}/api/v1/documents" \\
  -H "X-API-Key: sdss_live_YOUR_KEY" \\
  -F "file=@invoice.pdf" \\
  -F "collectionCode=SANDBOX" \\
  -F "title=Test Invoice" \\
  -F "externalReference=INV-2026-001"`}</pre>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold text-sm text-slate-900">
                      3. Fetch extracted text via the developer text endpoint
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono">{`curl -s "${apiOrigin}/api/v1/documents/{documentId}/text" \\
  -H "X-API-Key: sdss_live_YOUR_KEY"`}</pre>
                  </div>

                  <div>
                    <p className="mb-1.5 font-semibold text-sm text-slate-900">
                      4. Search by reference number & optionally narrow access with X-On-Behalf-Of
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono">{`curl -s "${apiOrigin}/api/v1/documents?externalReference=INV-2026-001" \\
  -H "X-API-Key: sdss_live_YOUR_KEY" \\
  -H "X-On-Behalf-Of: officer@company.local"`}</pre>
                  </div>
                  <div>
                    <p className="mb-1.5 font-semibold text-sm text-slate-900">Verify signed webhook events</p>
                    <p className="mb-2 text-slate-600">Verify the raw request body before parsing it. The signature is HMAC-SHA256 of <code>timestamp + "." + rawBody</code>.</p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono">{`const signed = Buffer.from(timestamp + "." + rawBody);
const expected = "sha256=" + crypto
  .createHmac("sha256", webhookSecret)
  .update(signed)
  .digest("hex");
if (expected !== req.headers["x-sdss-signature"]) throw new Error("Invalid signature");`}</pre>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
