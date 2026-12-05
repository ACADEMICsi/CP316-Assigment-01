import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeSlash, WarningCircle } from '@phosphor-icons/react';
import { canManagePeople } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextFieldErrors: Record<string, string> = {};
    if (!email.trim()) nextFieldErrors.email = 'Enter your work email address';
    if (!password) nextFieldErrors.password = 'Enter your password';
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email.trim(), password);
      if (user.role === 'DEVELOPER') {
        navigate('/developer-portal', { replace: true });
      } else {
        navigate(canManagePeople(user) ? '/admin/users' : '/dashboard', { replace: true });
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to reach the server. Check your connection and try again');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Welcome back"
      subtitle="Sign in with your company-issued account credentials."
      panelTitle="Central document library for your company"
      panelSummary="Your department determines which company records are available to you. Files are checked before they become part of the shared library."
    >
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
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#0f172a]">
            Work email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className="sdss-input"
            placeholder="name@company.com"
          />
          {fieldErrors.email && (
            <p id="login-email-error" className="mt-1.5 text-xs text-[#dc2626]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#0f172a]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#2563eb] hover:text-[#1d4ed8] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              className="sdss-input pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#64748b] hover:text-[#0f172a]"
            >
              {showPassword ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="login-password-error" className="mt-1.5 text-xs text-[#dc2626]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="sdss-btn-3d h-11 w-full px-5 text-sm"
        >
          {submitting ? 'Signing in...' : 'Log in'}
        </button>

        <div className="border-t border-[#e2e8f0] pt-5 text-xs leading-relaxed text-[#64748b] space-y-2">
          <p>
            New employee? Ask HR or your system administrator for a single-use account setup link,
            or{' '}
            <Link to="/set-password" className="font-medium text-[#0f172a] underline underline-offset-2">
              enter an existing setup token
            </Link>
            .
          </p>
          <p>
            External developer or partner system?{' '}
            <Link to="/developers" className="font-medium text-[#0f172a] underline underline-offset-2">
              Apply for API access at /developers
            </Link>
            .
          </p>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
