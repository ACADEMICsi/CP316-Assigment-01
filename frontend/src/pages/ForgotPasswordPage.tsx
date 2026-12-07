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
      panelSummary="Reset links expire after 60 minutes, work only once, and automatically sign out older sessions once you save a new password."
      imageSrc="/images/feature-ocr-search.jpg"
      imageAlt="Minimalist sunlit office desk with a structured document tray beside a tablet"
    >
      {submittedMessage ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#ebebeb] bg-[#faf9f7] p-5">
            <div className="flex items-start gap-3">
              <EnvelopeSimple
                size={20}
                weight="regular"
                className="mt-0.5 shrink-0 text-[#222222]"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-sm leading-relaxed text-[#484848]">
                <p className="font-semibold text-[#222222]">Check your inbox</p>
                <p>{submittedMessage}</p>
                <p className="text-xs text-[#6a6a6a]">
                  If you do not receive an email, contact an administrator for a manual reset link.
                </p>
              </div>
            </div>
          </div>

          <Link
            to="/login"
            className="sdss-btn-3d h-12 w-full px-5 text-sm no-underline"
          >
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#c81e1e]"
            >
              <WarningCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#222222]">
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
              <p id="forgot-email-error" className="mt-1.5 text-xs text-[#c81e1e]">
                {fieldError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="sdss-btn-3d h-12 w-full px-5 text-sm"
          >
            {submitting ? 'Sending reset link...' : 'Send reset link'}
          </button>

          <p className="border-t border-[#ebebeb] pt-5 text-xs text-[#595959]">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-medium text-[#222222] underline underline-offset-2 transition-colors hover:text-[#000000]"
            >
              Back to log in
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
