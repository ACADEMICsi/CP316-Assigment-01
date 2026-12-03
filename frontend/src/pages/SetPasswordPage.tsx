import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, Eye, EyeSlash } from '@phosphor-icons/react';
import { setupPassword } from '../api/auth';
import { ApiError } from '../api/client';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function SetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') ?? '';

  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const byteLength = useMemo(() => getUtf8ByteLength(password), [password]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: Record<string, string> = {};
    if (!token.trim()) nextErrors.token = 'A valid setup link token is required';
    if (password.length < 15) {
      nextErrors.password = 'Password must be at least 15 characters long';
    } else if (byteLength > 72) {
      nextErrors.password = 'Password must be 72 bytes or fewer';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setError(null);
    setSubmitting(true);

    try {
      await setupPassword({
        token: token.trim(),
        password,
        confirmPassword,
      });
      setCompleted(true);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to save your password. Try again shortly');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Set your password"
      subtitle="Use a long passphrase you can remember. Spaces and pasted passphrases are welcome."
      panelTitle="Single-use account setup"
      panelSummary="Setup and reset links expire after 24 hours and can only be used once. Once saved, your account becomes active immediately."
    >
      {completed ? (
        <div className="space-y-6">
          <div className="rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7] p-6">
            <div className="flex items-start gap-3">
              <CheckCircle size={22} weight="regular" className="mt-0.5 shrink-0 text-[#166534]" aria-hidden="true" />
              <div className="space-y-1 text-sm text-[#3f3f3f]">
                <p className="font-medium text-[#222222]">Password saved</p>
                <p>Your account is now active. Sign in with your email and new password.</p>
              </div>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] transition-colors"
          >
            Continue to log in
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

          {!tokenFromUrl && (
            <div>
              <label htmlFor="setup-token" className="block text-sm font-medium text-[#222222] mb-1.5">
                Setup token
              </label>
              <input
                id="setup-token"
                name="token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                aria-invalid={Boolean(fieldErrors.token)}
                className="sdss-input"
                placeholder="Paste the token from your administrator link"
              />
              {fieldErrors.token && (
                <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.token}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="setup-password" className="block text-sm font-medium text-[#222222] mb-1.5">
              New password
            </label>
            <div className="relative">
              <input
                id="setup-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby="password-rules"
                className="sdss-input pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-[#6a6a6a] hover:text-[#222222]"
              >
                {showPassword ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="setup-confirm" className="block text-sm font-medium text-[#222222] mb-1.5">
              Confirm password
            </label>
            <div className="relative">
              <input
                id="setup-confirm"
                name="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                className="sdss-input pr-12"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-[#6a6a6a] hover:text-[#222222]"
              >
                {showConfirm ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <div
            id="password-rules"
            className="rounded-lg border border-[#ebebeb] bg-[#f7f7f7] px-4 py-3 text-xs leading-relaxed text-[#3f3f3f]"
          >
            <p className="font-medium text-[#222222]">Password rules</p>
            <ul className="mt-1.5 space-y-1 list-disc pl-4">
              <li>Use 15 to 64 characters (up to 72 bytes maximum).</li>
              <li>Spaces and pasting from a password manager are allowed.</li>
              <li>No special symbols or numbers are required; avoid common phrases.</li>
            </ul>
            {password.length > 0 && (
              <p className="mt-2 font-medium text-[#6a6a6a] tabular-nums">
                Current length: {password.length} characters ({byteLength} / 72 bytes)
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] disabled:cursor-not-allowed disabled:bg-[#f3a6b8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
          >
            {submitting ? 'Saving password...' : 'Save password'}
          </button>
        </form>
      )}
    </AuthSplitLayout>
  );
}
