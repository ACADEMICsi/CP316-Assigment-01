import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle, Code, ShieldCheck } from '@phosphor-icons/react';
import {
  applyAsDeveloper,
  getPublicDeveloperOptions,
  type AccessPermission,
  type DeveloperApplicationResponse,
  type DeveloperPublicOptions,
} from '../api/access';
import { ApiError } from '../api/client';

const PERMISSIONS: AccessPermission[] = ['SUBMIT', 'READ'];

export function DeveloperApplyPage() {
  const [options, setOptions] = useState<DeveloperPublicOptions | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [developerName, setDeveloperName] = useState('');
  const [email, setEmail] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [systemName, setSystemName] = useState('');
  const [owningDepartmentCode, setOwningDepartmentCode] = useState('');
  const [purpose, setPurpose] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [selectedGrants, setSelectedGrants] = useState<Record<string, boolean>>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<DeveloperApplicationResponse | null>(null);

  useEffect(() => {
    let active = true;
    getPublicDeveloperOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch(() => {
        if (active) setError('Unable to load available departments and collections. Please retry.');
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleGrant(collectionCode: string, perm: AccessPermission) {
    const key = `${collectionCode}:${perm}`;
    setSelectedGrants((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const requestedGrants = Object.entries(selectedGrants)
        .filter(([, checked]) => checked)
        .map(([key]) => {
          const [collectionCode, permission] = key.split(':') as [string, AccessPermission];
          return { collectionCode, permission };
        });

      const res = await applyAsDeveloper({
        developerName,
        email,
        organizationName: organizationName.trim() || undefined,
        systemName,
        owningDepartmentCode,
        purpose,
        webhookUrl: webhookUrl.trim() || undefined,
        requestedGrants,
      });
      setSubmitted(res);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit developer application');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#fafafa] text-[#0f172a]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5 no-underline text-[#0f172a]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f172a] text-white">
              <ShieldCheck size={17} weight="bold" />
            </span>
            <span className="text-sm font-semibold tracking-tight">SDSS Developers</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 no-underline"
            >
              <ArrowLeft size={14} />
              Home
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-900 hover:bg-slate-50 no-underline"
            >
              Developer Portal Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Code size={14} />
            API Integration Onboarding
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Apply for SDSS Developer API Access
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Integrate your application with SDSS for ClamAV malware scanning, Apache Tika and Tesseract OCR text extraction, and secure document retrieval. Once approved by collection owners and activated by an administrator, you will receive a Developer Portal login to manage, rotate, and register multiple system API keys.
          </p>
        </div>

        {submitted ? (
          <div className="rounded-xl border border-emerald-200 bg-white p-6 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Application submitted for {submitted.systemName}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{submitted.message}</p>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
              <p>
                <strong>Applicant email:</strong> {submitted.developerEmail}
              </p>
              <p>
                <strong>Status:</strong> {submitted.status.replace('_', ' ')}
              </p>
              <p>
                <strong>Next step:</strong> Watch your email for your one-time Developer Portal password setup link once approved and activated.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 no-underline"
              >
                Go to Sign In
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(null);
                  setSystemName('');
                  setPurpose('');
                  setSelectedGrants({});
                }}
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Submit another application
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
          >
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                1. Developer or Organization Details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Full name
                  </label>
                  <input
                    required
                    value={developerName}
                    onChange={(e) => setDeveloperName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Email address
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@partner-systems.io"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Company or team name (optional — leave blank for Individual Developer)
                </label>
                <input
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Acme Construction Integrations Ltd."
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                2. First System Integration
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    System name
                  </label>
                  <input
                    required
                    value={systemName}
                    onChange={(e) => setSystemName(e.target.value)}
                    placeholder="e.g. Site Field Scanner App"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Sponsoring / target department
                  </label>
                  <select
                    required
                    disabled={loadingOptions}
                    value={owningDepartmentCode}
                    onChange={(e) => setOwningDepartmentCode(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-slate-500 focus:outline-none"
                  >
                    <option value="">
                      {loadingOptions ? 'Loading departments...' : 'Select department'}
                    </option>
                    {(options?.departments ?? []).map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Integration purpose
                </label>
                <textarea
                  required
                  rows={3}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Describe what documents your application will submit for scanning, text extraction, or verification."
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
            </div>

            <div className="border-t border-slate-200 pt-6 space-y-3">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  3. Requested Collections & Permissions
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Leave unchecked if you only need Sandbox access first. Each business collection requires approval from its department head.
                </p>
              </div>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                {(options?.collections ?? []).map((col) => (
                  <div
                    key={col.code}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{col.name}</div>
                      {col.description && (
                        <p className="text-xs text-slate-500">{col.description}</p>
                      )}
                    </div>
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

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
              <p className="text-xs text-slate-500">
                Already have a Developer Portal account?{' '}
                <Link to="/login" className="font-medium text-slate-900 underline">
                  Sign in here
                </Link>{' '}
                to register additional systems.
              </p>
              <button
                type="submit"
                disabled={submitting || loadingOptions}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting application...' : 'Submit API Application'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
