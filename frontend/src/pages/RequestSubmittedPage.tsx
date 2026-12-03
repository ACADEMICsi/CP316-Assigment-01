import { Link } from 'react-router-dom';
import { CheckCircle } from '@phosphor-icons/react';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function RequestSubmittedPage() {
  return (
    <AuthSplitLayout
      title="Request received"
      subtitle="Your details have been recorded for administrator review."
    >
      <div className="rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7] p-6">
        <div className="flex items-start gap-3">
          <CheckCircle size={22} weight="regular" className="mt-0.5 shrink-0 text-[#166534]" aria-hidden="true" />
          <div className="space-y-2 text-sm leading-relaxed text-[#3f3f3f]">
            <p className="font-medium text-[#222222]">What happens next</p>
            <p>
              An administrator will confirm your identity and department. If approved, they
              will send you a one-time setup link valid for 24 hours so you can set your
              password.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Link
          to="/login"
          className="inline-flex h-12 items-center justify-center rounded-lg bg-[#e00b41] px-6 text-sm font-medium text-white hover:bg-[#c10938] transition-colors"
        >
          Go to log in
        </Link>
        <Link
          to="/"
          className="inline-flex h-12 items-center justify-center rounded-lg border border-[#222222] bg-white px-6 text-sm font-medium text-[#222222] hover:bg-[#f7f7f7] transition-colors"
        >
          Return to overview
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
