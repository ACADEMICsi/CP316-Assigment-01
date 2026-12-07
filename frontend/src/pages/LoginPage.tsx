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
      title="Sign in to SDSS"
      subtitle="Use your company work email and password to open your library."
      panelTitle="Your company records, verified and organized"
      panelSummary="Your department sets which collections you can view or manage. Every file is checked automatically before it enters the shared library."
      imageSrc="/images/auth-panel.jpg"
      imageAlt="Sunlit architectural desk with wooden shelving and neatly stacked archival folders"
    >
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
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#222222]">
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
            <p id="login-email-error" className="mt-1.5 text-xs text-[#c81e1e]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#222222]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#222222] underline underline-offset-2 transition-colors hover:text-[#000000]"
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
              className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6a6a6a] transition-colors hover:text-[#222222] cursor-pointer"
            >
              {showPassword ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="login-password-error" className="mt-1.5 text-xs text-[#c81e1e]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="sdss-btn-3d h-12 w-full px-5 text-sm"
        >
          {submitting ? 'Signing in...' : 'Log in'}
        </button>

        <div className="space-y-2 border-t border-[#ebebeb] pt-5 text-xs leading-relaxed text-[#595959]">
          <p>
            New employee? Ask HR or an administrator for your single-use account setup link, or{' '}
            <Link
              to="/set-password"
              className="font-medium text-[#222222] underline underline-offset-2 transition-colors hover:text-[#000000]"
            >
              enter an existing setup token
            </Link>
            .
          </p>
          <p>
            External developer or partner system?{' '}
            <Link
              to="/developers"
              className="font-medium text-[#222222] underline underline-offset-2 transition-colors hover:text-[#000000]"
            >
              Request integration access
            </Link>
            .
          </p>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
