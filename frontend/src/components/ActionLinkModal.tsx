import { useState } from 'react';
import { Check, Copy, EnvelopeSimple, WarningCircle, X } from '@phosphor-icons/react';

interface ActionLinkModalProps {
  title: string;
  recipientEmail: string;
  actionUrl: string;
  expiresAt: string;
  emailSent: boolean;
  emailStatusMessage: string;
  onClose: () => void;
}

export function ActionLinkModal({
  title,
  recipientEmail,
  actionUrl,
  expiresAt,
  emailSent,
  emailStatusMessage,
  onClose,
}: ActionLinkModalProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(actionUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: user can still copy directly from the readonly input.
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-link-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#e2e8f0] bg-white p-6 text-[#0f172a] shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="action-link-title" className="text-lg font-semibold">
              {title}
            </h2>
            <p className="mt-1 text-sm text-[#64748b]">For {recipientEmail}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            <X size={16} weight="regular" />
          </button>
        </div>

        <div
          className={`mt-4 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
            emailSent
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-amber-200 bg-amber-50 text-[#92400e]'
          }`}
        >
          {emailSent ? (
            <EnvelopeSimple size={18} weight="regular" className="mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <WarningCircle size={18} weight="regular" className="mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <p className="leading-relaxed">
            {emailSent
              ? `${emailStatusMessage}. You can also copy the one-time link below as a backup.`
              : `${emailStatusMessage}. Copy and share this one-time link through a trusted channel.`}
          </p>
        </div>

        <div className="mt-5">
          <label htmlFor="generated-action-url" className="mb-1.5 block text-xs font-medium text-[#64748b]">
            One-time link (expires {new Date(expiresAt).toLocaleString()})
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="generated-action-url"
              type="text"
              readOnly
              value={actionUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="sdss-input flex-1 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="sdss-btn-3d h-11 shrink-0 px-4 text-sm"
            >
              {copied ? <Check size={16} weight="regular" /> : <Copy size={16} weight="regular" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="mt-3 text-xs text-[#64748b]">
            This link is shown only once and expires after 24 hours.
          </p>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="sdss-btn-3d-secondary h-10 px-5 text-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
