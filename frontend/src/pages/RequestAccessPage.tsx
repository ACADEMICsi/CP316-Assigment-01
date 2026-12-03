import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { submitAccessRequest } from '../api/auth';
import { ApiError } from '../api/client';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function RequestAccessPage() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextFieldErrors: Record<string, string> = {};
    if (!name.trim()) nextFieldErrors.name = 'Full name is required';
    if (!email.trim()) nextFieldErrors.email = 'Work email is required';
    if (!department.trim()) nextFieldErrors.department = 'Department is required';
    if (reason.trim().length < 10) {
      nextFieldErrors.reason = 'Provide a brief reason (at least 10 characters)';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setError(null);
    setSubmitting(true);

    try {
      await submitAccessRequest({
        name: name.trim(),
        email: email.trim(),
        department: department.trim(),
        reason: reason.trim(),
      });
      navigate('/request-submitted', { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to submit your request right now. Try again shortly');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Request access"
      subtitle="An administrator reviews every request before issuing a one-time setup link."
      panelTitle="Identity verification before activation"
      panelSummary="New accounts default to the Staff role. Administrators confirm your department and identity before generating your 24-hour setup link."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#c13515]/30 bg-[#fff5f5] px-4 py-3 text-sm text-[#c13515]"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="req-name" className="block text-sm font-medium text-[#222222] mb-1.5">
            Full name
          </label>
          <input
            id="req-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            className="sdss-input"
            placeholder="Amina Bakari"
          />
          {fieldErrors.name && <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="req-email" className="block text-sm font-medium text-[#222222] mb-1.5">
            Work email
          </label>
          <input
            id="req-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            className="sdss-input"
            placeholder="amina.bakari@organisation.org"
          />
          {fieldErrors.email && <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="req-department" className="block text-sm font-medium text-[#222222] mb-1.5">
            Department
          </label>
          <input
            id="req-department"
            name="department"
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            aria-invalid={Boolean(fieldErrors.department)}
            className="sdss-input"
            placeholder="Finance, HR, or Operations"
          />
          {fieldErrors.department && (
            <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.department}</p>
          )}
        </div>

        <div>
          <label htmlFor="req-reason" className="block text-sm font-medium text-[#222222] mb-1.5">
            Reason for access
          </label>
          <textarea
            id="req-reason"
            name="reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-invalid={Boolean(fieldErrors.reason)}
            className="sdss-textarea"
            placeholder="Briefly state which documents you submit or review."
          />
          {fieldErrors.reason && (
            <p className="mt-1.5 text-sm text-[#c13515]">{fieldErrors.reason}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#e00b41] px-6 text-base font-medium text-white hover:bg-[#c10938] disabled:cursor-not-allowed disabled:bg-[#f3a6b8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]"
        >
          {submitting ? 'Submitting request...' : 'Submit request'}
        </button>

        <p className="border-t border-[#ebebeb] pt-5 text-sm text-[#6a6a6a]">
          Already have an active account?{' '}
          <Link
            to="/login"
            className="font-medium text-[#222222] underline underline-offset-2 hover:text-[#e00b41]"
          >
            Log in
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}
