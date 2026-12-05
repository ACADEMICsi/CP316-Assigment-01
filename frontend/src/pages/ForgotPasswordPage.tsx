import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { EnvelopeSimple, WarningCircle } from '@phosphor-icons/react';
import { requestPasswordReset } from '../api/auth';
import { ApiError } from '../api/client';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!email.trim()) {
      setFieldError('Enter your registered work email address');
      return;
    }

    setFieldError(null);
    setError(null);
    setSubmitting(true);

    try {
      const res = await requestPasswordReset(email.trim());
      setSubmittedMessage(res.message);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fieldErrors?.email) setFieldError(err.fieldErrors.email);
      } else {
        setError('Unable to send reset request right now. Try again shortly');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Reset your password"
      subtitle="Enter your registered work email to receive a one-time reset link."
      panelTitle="Short-lived, single-use reset links"
      panelSummary="Reset links expire after 60 minutes, work only once, and automatically revoke active sessions when you choose a new password."
    >
      {submittedMessage ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
            <div className="flex items-start gap-3">
              <EnvelopeSimple
                size={20}
                weight="regular"
                className="mt-0.5 shrink-0 text-[#2563eb]"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-sm leading-relaxed text-[#334155]">
                <p className="font-semibold text-[#0f172a]">Check your inbox</p>
                <p>{submittedMessage}</p>
                <p className="text-xs text-[#64748b]">
                  If you do not receive an email, contact an administrator for a manual reset link.
                </p>
              </div>
            </div>
          </div>

          <Link
            to="/login"
            className="sdss-btn-3d h-11 w-full px-5 text-sm"
          >
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#dc2626]"
            >
              <WarningCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#0f172a]">
              Work email
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? 'forgot-email-error' : undefined}
              className="sdss-input"
              placeholder="name@company.com"
            />
            {fieldError && (
              <p id="forgot-email-error" className="mt-1.5 text-xs text-[#dc2626]">
                {fieldError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="sdss-btn-3d h-11 w-full px-5 text-sm"
          >
            {submitting ? 'Sending reset link...' : 'Send reset link'}
          </button>

          <p className="border-t border-[#e2e8f0] pt-5 text-xs text-[#64748b]">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-medium text-[#2563eb] hover:text-[#1d4ed8] hover:underline"
            >
              Back to log in
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
