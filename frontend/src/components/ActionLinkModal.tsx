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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-link-title"
    >
      <div className="w-full max-w-lg rounded-[14px] bg-white p-6 sdss-card-shadow">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="action-link-title" className="text-lg font-semibold text-[#222222]">
              {title}
            </h2>
            <p className="mt-1 text-sm text-[#6a6a6a]">
              For {recipientEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f2f2f2] text-[#222222] hover:bg-[#ebebeb]"
          >
            <X size={16} weight="regular" />
          </button>
        </div>

        <div
          className={`mt-4 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
            emailSent
              ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#166534]'
              : 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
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
          <label htmlFor="generated-action-url" className="block text-xs font-medium text-[#6a6a6a] mb-1.5">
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
              className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#e00b41] px-5 text-sm font-medium text-white hover:bg-[#c10938] transition-colors"
            >
              {copied ? <Check size={16} weight="regular" /> : <Copy size={16} weight="regular" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="mt-3 text-xs text-[#6a6a6a]">
            This link is shown only once and expires after 24 hours.
          </p>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#222222] bg-white px-5 text-sm font-medium text-[#222222] hover:bg-[#f7f7f7]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
