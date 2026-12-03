import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { EnvelopeSimple } from '@phosphor-icons/react';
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
          <div className="rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7] p-6">
            <div className="flex items-start gap-3">
              <EnvelopeSimple
                size={22}
                weight="regular"
                className="mt-0.5 shrink-0 text-[#222222]"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-sm leading-relaxed text-[#3f3f3f]">
                <p className="font-medium text-[#222222]">Check your inbox</p>
                <p>{submittedMessage}</p>
                <p className="text-xs text-[#6a6a6a]">
                  If you do not receive an email, contact an administrator for a manual reset link.
                </p>
              </div>
            </div>
          </div>

          <Link
            to="/login"
            className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] transition-colors"
          >
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#c13515]/30 bg-[#fff5f5] px-4 py-3 text-sm text-[#c13515]"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="block text-sm font-medium text-[#222222] mb-1.5">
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
              placeholder="name@organisation.org"
            />
            {fieldError && (
              <p id="forgot-email-error" className="mt-1.5 text-sm text-[#c13515]">
                {fieldError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] disabled:cursor-not-allowed disabled:bg-[#f3a6b8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
          >
            {submitting ? 'Sending reset link...' : 'Send reset link'}
          </button>

          <p className="border-t border-[#ebebeb] pt-5 text-sm text-[#6a6a6a]">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-medium text-[#222222] underline underline-offset-2 hover:text-[#e00b41]"
            >
              Back to log in
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
