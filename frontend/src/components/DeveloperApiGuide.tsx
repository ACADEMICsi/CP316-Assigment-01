import { useState } from 'react';
import { BellRinging, ShieldWarning } from '@phosphor-icons/react';

interface DeveloperApiGuideProps {
  apiOrigin: string;
  isDark?: boolean;
  defaultCollection?: string;
}

export function DeveloperApiGuide({
  apiOrigin,
  isDark = false,
  defaultCollection = 'SANDBOX',
}: DeveloperApiGuideProps) {
  const [keyMode, setKeyMode] = useState<'env' | 'raw'>('env');

  const keyHeaderValue = keyMode === 'env' ? '$SDSS_API_KEY' : 'sdss_live_YOUR_RAW_KEY';

  const cardSurface = isDark
    ? 'border-[#262626] bg-[#141414] text-[#f4f4f5]'
    : 'border-slate-200 bg-white text-slate-900';
  const mutedText = isDark ? 'text-[#a1a1aa]' : 'text-slate-600';
  const codeBlock = isDark
    ? 'overflow-x-auto rounded-lg border border-[#262626] bg-[#0e0e0e] p-3 font-mono text-[#e4e4e7]'
    : 'overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-slate-900';
  const calloutAmber = isDark
    ? 'rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 text-amber-100'
    : 'rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950';
  const calloutInfo = isDark
    ? 'rounded-xl border border-[#2d2d2d] bg-[#1b1b1b] p-4 text-[#e4e4e7]'
    : 'rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-800';
  const pillBase = isDark
    ? 'border-[#333333] bg-[#0e0e0e] text-[#a1a1aa]'
    : 'border-slate-200 bg-white text-slate-600';
  const pillActive = isDark
    ? 'border-white bg-white text-[#0a0a0a]'
    : 'border-slate-900 bg-slate-900 text-white';

  return (
    <div className={`rounded-xl border p-6 space-y-6 max-w-4xl ${cardSurface}`}>
      {/* Header + API Base URL */}
      <div className="space-y-2">
        <h2 className="text-base font-semibold">SDSS REST API Integration Guide</h2>
        <p className={`text-sm ${mutedText}`}>
          All external API calls target the SDSS backend directly and authenticate with your{' '}
          <code>X-API-Key</code> header. Test against <code>SANDBOX</code> first, then use your approved collections.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className={`font-semibold uppercase tracking-wide ${mutedText}`}>API Base URL:</span>
          <code
            className={`rounded-md border px-2.5 py-1 font-mono ${
              isDark ? 'border-[#333333] bg-[#0e0e0e] text-white' : 'border-slate-200 bg-slate-100 text-slate-900'
            }`}
          >
            {apiOrigin}
          </code>
        </div>
      </div>

      {/* Dedicated API Key Handling Section: Environment Variables vs Raw Key */}
      <div className={`${calloutAmber} space-y-3`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldWarning size={18} className="mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold">API Key Security: Environment Variables vs. Raw Key</h3>
              <p className="mt-0.5 text-xs opacity-90">
                Your raw key (<code>sdss_live_...</code>) is displayed only once when issued or rotated because SDSS stores only its hash.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-amber-300/60 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setKeyMode('env')}
              className={`rounded-md border px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                keyMode === 'env' ? pillActive : pillBase
              }`}
            >
              Env variable
            </button>
            <button
              type="button"
              onClick={() => setKeyMode('raw')}
              className={`rounded-md border px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                keyMode === 'raw' ? pillActive : pillBase
              }`}
            >
              Raw key
            </button>
          </div>
        </div>

        <ul className="list-disc pl-5 space-y-1 text-xs opacity-95">
          <li>
            <strong>Production apps (recommended):</strong> Store the raw key in a server-side environment variable (<code>SDSS_API_KEY</code>) or secret manager. Never commit raw keys to Git or expose them in browser JavaScript.
          </li>
          <li>
            <strong>Quick terminal testing (raw key):</strong> You can paste the raw <code>sdss_live_...</code> key directly into the <code>X-API-Key</code> header for quick local <code>curl</code> tests, then rotate it immediately if it is ever shared or logged.
          </li>
          <li>
            <strong>Header only:</strong> Always pass the key in the <code>X-API-Key</code> request header, never in URL query parameters.
          </li>
        </ul>

        {keyMode === 'env' && (
          <pre className={`${codeBlock} text-xs`}>{`# Linux / macOS
export SDSS_API_KEY="sdss_live_YOUR_RAW_KEY"

# Windows PowerShell
$env:SDSS_API_KEY="sdss_live_YOUR_RAW_KEY"`}</pre>
        )}
      </div>

      {/* Step-by-step API Examples */}
      <div className="space-y-5 text-xs">
        <div>
          <p className="mb-1.5 font-semibold text-sm">1. Verify your active collection grants</p>
          <pre className={codeBlock}>{`curl -s "${apiOrigin}/api/v1/grants/me" \\
  -H "X-API-Key: ${keyHeaderValue}"`}</pre>
        </div>

        <div>
          <p className="mb-1.5 font-semibold text-sm">
            2. Upload a document (synchronous ClamAV scan + Tika/Tesseract extraction)
          </p>
          <p className={`mb-2 ${mutedText}`}>
            <code>POST /api/v1/documents</code> isolates the upload in quarantine, scans it with ClamAV, promotes clean files to clean storage, extracts searchable text, and immediately returns the final <code>status</code> (<code>ACCEPTED</code>, <code>REJECTED</code>, or <code>PENDING_SCAN</code>) and <code>id</code> in the HTTP response.
          </p>
          <pre className={codeBlock}>{`curl -s -X POST "${apiOrigin}/api/v1/documents" \\
  -H "X-API-Key: ${keyHeaderValue}" \\
  -F "file=@invoice.pdf" \\
  -F "collectionCode=${defaultCollection}" \\
  -F "title=Acme Tower Invoice" \\
  -F "documentType=INVOICE" \\
  -F "externalReference=INV-2026-001"`}</pre>
        </div>

        <div className="space-y-2.5">
          <p className="font-semibold text-sm">
            3. Retrieve the full clean document, metadata, or extracted text
          </p>
          <p className={mutedText}>
            With a <code>READ</code> grant on the collection, your system is not limited to extracted text — you can retrieve full metadata, download the entire verified file, or fetch lightweight extracted text:
          </p>
          <pre className={codeBlock}>{`# 3a. Download the entire verified clean document (200 OK if ACCEPTED, 409 if not clean, 404 if unauthorized)
curl -L -o downloaded-invoice.pdf "${apiOrigin}/api/v1/documents/{documentId}/file" \\
  -H "X-API-Key: ${keyHeaderValue}"

# 3b. Get full document metadata (status, scanStatus, SHA-256 checksum, extractedText, record links)
curl -s "${apiOrigin}/api/v1/documents/{documentId}" \\
  -H "X-API-Key: ${keyHeaderValue}"

# 3c. Fetch extracted text and extraction status only (lightweight)
curl -s "${apiOrigin}/api/v1/documents/{documentId}/text" \\
  -H "X-API-Key: ${keyHeaderValue}"`}</pre>
        </div>

        <div>
          <p className="mb-1.5 font-semibold text-sm">
            4. Search by reference, link to business records, or narrow with <code>X-On-Behalf-Of</code>
          </p>
          <pre className={codeBlock}>{`# Search accessible documents (optionally narrowed to a specific staff user's permissions)
curl -s "${apiOrigin}/api/v1/documents?externalReference=INV-2026-001" \\
  -H "X-API-Key: ${keyHeaderValue}" \\
  -H "X-On-Behalf-Of: officer@company.local"

# Attach an accepted document to your external deal/PO by reference (no duplicate upload)
curl -s -X POST "${apiOrigin}/api/v1/documents/{documentId}/links" \\
  -H "X-API-Key: ${keyHeaderValue}" \\
  -H "Content-Type: application/json" \\
  -d '{"recordType":"PURCHASE_ORDER","externalRecordId":"PO-2026-884","note":"Matched supplier invoice"}'`}</pre>
        </div>

        {/* Dedicated Instant Notifications & Webhooks Section */}
        <div className={`${calloutInfo} space-y-3`}>
          <div className="flex items-start gap-2.5">
            <BellRinging size={18} className="mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold">5. Instant Upload &amp; Rescan Notifications (Response + Signed Webhooks)</h3>
              <p className={`mt-0.5 text-xs ${mutedText}`}>
                External API integrations receive real-time results through two channels:
              </p>
            </div>
          </div>

          <ol className="list-decimal pl-5 space-y-1 text-xs">
            <li>
              <strong>Immediate upload response:</strong> The <code>201 Created</code> JSON returned by <code>POST /api/v1/documents</code> already contains <code>status</code>, <code>scanStatus</code>, <code>extractionStatus</code>, and <code>extractedText</code>.
            </li>
            <li>
              <strong>Instant signed webhook push:</strong> If your system has a configured <code>webhookUrl</code>, SDSS immediately sends an HTTPS <code>POST</code> notification to <strong>only the submitting system</strong> when an upload finishes (<code>document.accepted</code>, <code>document.rejected</code>, or <code>document.pending_scan</code>) and again if a quarantined file is later rescanned. Failed deliveries automatically retry up to 3 times and appear under <strong>Webhook Deliveries</strong>.
            </li>
          </ol>

          <div className="space-y-1.5">
            <p className="font-semibold text-xs">Webhook HTTP headers &amp; JSON payload</p>
            <pre className={codeBlock}>{`POST https://api.yourapp.com/webhooks/sdss
Content-Type: application/json
X-SDSS-Event: document.accepted
X-SDSS-Timestamp: 1765470000
X-SDSS-Signature: sha256=<hmac-sha256-hex>

{
  "event": "document.accepted",
  "documentId": "828c9db7-...",
  "referenceCode": "REC-CON-2026-A1B2C3",
  "collectionCode": "${defaultCollection}",
  "externalReference": "INV-2026-001",
  "status": "ACCEPTED",
  "scanStatus": "CLEAN",
  "timestamp": 1765470000
}`}</pre>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-xs">Verify the HMAC-SHA256 signature on the raw body</p>
            <p className={mutedText}>
              Compute HMAC-SHA256 over <code>timestamp + &quot;.&quot; + rawBody</code> using your webhook secret stored in an environment variable (<code>SDSS_WEBHOOK_SECRET</code>) before parsing the JSON.
            </p>
            <pre className={codeBlock}>{`const crypto = require("crypto");

const timestamp = req.headers["x-sdss-timestamp"];
const received = req.headers["x-sdss-signature"] || "";
const expected = "sha256=" + crypto
  .createHmac("sha256", process.env.SDSS_WEBHOOK_SECRET)
  .update(timestamp + "." + rawBody)
  .digest("hex");

const valid =
  received.length === expected.length &&
  crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
if (!valid) return res.status(401).send("Invalid signature");`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
