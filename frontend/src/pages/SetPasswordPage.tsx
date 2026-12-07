import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, Eye, EyeSlash, WarningCircle } from '@phosphor-icons/react';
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
      subtitle="Choose a long passphrase you can remember. Spaces and password managers are welcome."
      panelTitle="Single-use account setup"
      panelSummary="Setup links expire after 24 hours and work only once. As soon as your password is saved, your account becomes active."
      imageSrc="/images/feature-scan.jpg"
      imageAlt="Neatly organized archival folders and linen binders on a calm light surface"
    >
      {completed ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle size={20} weight="regular" className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div className="space-y-1 text-sm text-[#484848]">
                <p className="font-semibold text-[#222222]">Password saved</p>
                <p>Your account is now active. Sign in with your email and new password.</p>
              </div>
            </div>
          </div>
          <Link
            to="/login"
            className="sdss-btn-3d h-12 w-full px-5 text-sm no-underline"
          >
            Continue to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#c81e1e]"
            >
              <WarningCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {!tokenFromUrl && (
            <div>
              <label htmlFor="setup-token" className="mb-1.5 block text-xs font-semibold text-[#222222]">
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
                placeholder="Paste the token from your setup link"
              />
              {fieldErrors.token && (
                <p className="mt-1.5 text-xs text-[#c81e1e]">{fieldErrors.token}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="setup-password" className="mb-1.5 block text-xs font-semibold text-[#222222]">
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
                className="sdss-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6a6a6a] transition-colors hover:text-[#222222] cursor-pointer"
              >
                {showPassword ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1.5 text-xs text-[#c81e1e]">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="setup-confirm" className="mb-1.5 block text-xs font-semibold text-[#222222]">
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
                className="sdss-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6a6a6a] transition-colors hover:text-[#222222] cursor-pointer"
              >
                {showConfirm ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1.5 text-xs text-[#c81e1e]">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <div
            id="password-rules"
            className="rounded-xl border border-[#ebebeb] bg-[#faf9f7] px-4 py-3 text-xs leading-relaxed text-[#484848]"
          >
            <p className="font-semibold text-[#222222]">Password rules</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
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
            className="sdss-btn-3d h-12 w-full px-5 text-sm"
          >
            {submitting ? 'Saving password...' : 'Save password'}
          </button>
        </form>
      )}
    </AuthSplitLayout>
  );
}
