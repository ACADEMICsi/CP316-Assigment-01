import { useState } from 'react';
import { Check, Copy, EnvelopeSimple, WarningCircle, X } from '@phosphor-icons/react';
import { useTheme } from '../theme/ThemeContext';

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
  const { isDark } = useTheme();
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-link-title"
    >
      <div className={`${isDark ? 'sdss-media-frame-dark' : 'sdss-media-frame'} w-full max-w-lg`}>
        <div
          className={`rounded-[14px] border p-6 ${
            isDark
              ? 'border-[#262626] bg-[#141414] text-white'
              : 'border-[#ebebeb] bg-white text-[#222222]'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="action-link-title" className="text-lg font-extrabold tracking-tight">
                {title}
              </h2>
              <p className={`mt-1 text-sm ${isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]'}`}>
                For {recipientEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer ${
                isDark
                  ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8] hover:text-white'
                  : 'border-[#e5e7eb] bg-[#faf9f7] text-[#222222] hover:bg-[#f1f1f1]'
              }`}
            >
              <X size={16} weight="bold" />
            </button>
          </div>

          <div
            className={`mt-4 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
              emailSent
                ? isDark
                  ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-emerald-200 bg-emerald-50 text-[#166534]'
                : isDark
                ? 'border-amber-500/35 bg-amber-500/15 text-amber-200'
                : 'border-amber-200 bg-amber-50 text-[#92400e]'
            }`}
          >
            {emailSent ? (
              <EnvelopeSimple size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <WarningCircle size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <p className="leading-relaxed">
              {emailSent
                ? `${emailStatusMessage}. You can also copy the one-time link below as a backup.`
                : `${emailStatusMessage}. Copy and share this one-time link through a trusted channel.`}
            </p>
          </div>

          <div className="mt-5">
            <label
              htmlFor="generated-action-url"
              className={`mb-1.5 block text-xs font-semibold ${
                isDark ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              One-time link (expires {new Date(expiresAt).toLocaleString()})
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="generated-action-url"
                type="text"
                readOnly
                value={actionUrl}
                onFocus={(e) => e.currentTarget.select()}
                className={`${isDark ? 'sdss-input-dark' : 'sdss-input'} flex-1 font-mono text-xs`}
              />
              <button
                type="button"
                onClick={handleCopy}
                className="sdss-btn-3d h-11 shrink-0 px-4 text-sm"
              >
                {copied ? <Check size={16} weight="bold" /> : <Copy size={16} weight="bold" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
            <p className={`mt-3 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              This link is shown only once and expires after 24 hours.
            </p>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className={`${isDark ? 'sdss-btn-3d-ink' : 'sdss-btn-3d-secondary'} h-10 px-5 text-sm`}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
