import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeSlash } from '@phosphor-icons/react';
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
      navigate(canManagePeople(user) ? '/admin/users' : '/dashboard', { replace: true });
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
      title="Log in"
      subtitle="Sign in with your company-issued SDSS account."
      panelTitle="Central document library for your company"
      panelSummary="Access is granted by department and position. Every file is stored in SeaweedFS quarantine, scanned with ClamAV, and indexed with Apache Tika and Tesseract OCR."
    >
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
          <label htmlFor="login-email" className="block text-sm font-medium text-[#222222] mb-1.5">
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
            <p id="login-email-error" className="mt-1.5 text-sm text-[#c13515]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#222222]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#6a6a6a] underline underline-offset-2 hover:text-[#222222]"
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
              className="sdss-input pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-[#6a6a6a] hover:text-[#222222] focus-visible:outline-2 focus-visible:outline-[#222222]"
            >
              {showPassword ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="login-password-error" className="mt-1.5 text-sm text-[#c13515]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] disabled:cursor-not-allowed disabled:bg-[#f3a6b8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
        >
          {submitting ? 'Signing in...' : 'Log in'}
        </button>

        <div className="border-t border-[#ebebeb] pt-5 text-sm text-[#6a6a6a]">
          <p>New employee? Ask HR or your system administrator for a one-time account setup link.</p>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
