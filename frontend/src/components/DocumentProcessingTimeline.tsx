import {
  ArrowsClockwise,
  CheckCircle,
  Clock,
  MinusCircle,
  SpinnerGap,
  Warning,
  XCircle,
} from '@phosphor-icons/react';
import { formatDateTime, type DocumentRecord } from '../api/documents';

export type TimelineStageState =
  | 'Queued'
  | 'Processing'
  | 'Completed'
  | 'Failed'
  | 'Skipped'
  | 'Awaiting retry';

export interface TimelineStage {
  id: string;
  stepNumber: number;
  title: string;
  componentName: string;
  state: TimelineStageState;
  timestamp: string | null;
  result: string;
  errorDetail?: string | null;
}

export function buildDocumentTimeline(doc: DocumentRecord): TimelineStage[] {
  const ext = doc.fileExtension.toUpperCase();
  const isImage = ext === 'PNG' || ext === 'JPG' || ext === 'JPEG';
  const isPdf = ext === 'PDF';

  const receivedStage: TimelineStage = {
    id: 'received',
    stepNumber: 1,
    title: 'Document received',
    componentName: 'SDSS Upload Gateway',
    state: 'Completed',
    timestamp: doc.createdAt,
    result: `Validated ${ext} payload (${doc.referenceCode}) and staged in quarantine.`,
  };

  let scanStage: TimelineStage;
  if (doc.scanStatus === 'CLEAN') {
    scanStage = {
      id: 'clamav',
      stepNumber: 2,
      title: 'Malware scanning',
      componentName: 'ClamAV (TCP INSTREAM)',
      state: 'Completed',
      timestamp: doc.updatedAt,
      result: doc.scanDetails ?? 'Clean: no malware signatures detected.',
    };
  } else if (doc.scanStatus === 'INFECTED') {
    scanStage = {
      id: 'clamav',
      stepNumber: 2,
      title: 'Malware scanning',
      componentName: 'ClamAV (TCP INSTREAM)',
      state: 'Failed',
      timestamp: doc.updatedAt,
      result: 'Threat detected and quarantined file purged from disk.',
      errorDetail: doc.scanDetails ?? 'Malware signature matched during scan.',
    };
  } else if (doc.scanStatus === 'SCANNER_UNAVAILABLE') {
    scanStage = {
      id: 'clamav',
      stepNumber: 2,
      title: 'Malware scanning',
      componentName: 'ClamAV (TCP INSTREAM)',
      state: 'Awaiting retry',
      timestamp: doc.updatedAt,
      result: 'File held in quarantine; download blocked until scan succeeds.',
      errorDetail: doc.scanDetails ?? 'ClamAV daemon unreachable.',
    };
  } else {
    scanStage = {
      id: 'clamav',
      stepNumber: 2,
      title: 'Malware scanning',
      componentName: 'ClamAV (TCP INSTREAM)',
      state: 'Processing',
      timestamp: doc.updatedAt,
      result: 'Streaming quarantined file to ClamAV scanner.',
    };
  }

  let tikaStage: TimelineStage;
  if (doc.status === 'REJECTED') {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Skipped',
      timestamp: null,
      result: 'Skipped: infected files never enter extraction.',
    };
  } else if (doc.status === 'PENDING_SCAN' || doc.status === 'RECEIVED') {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Queued',
      timestamp: null,
      result: 'Blocked until ClamAV verifies file integrity.',
    };
  } else if (isImage) {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Skipped',
      timestamp: null,
      result: `Image upload (${ext}) routes directly to Tesseract OCR.`,
    };
  } else if (doc.extractionMethod === 'TIKA') {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Completed',
      timestamp: doc.updatedAt,
      result: 'Digital text extracted via Apache Tika REST.',
    };
  } else if (doc.extractionMethod === 'TESSERACT_OCR' && isPdf) {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Skipped',
      timestamp: doc.updatedAt,
      result: 'PDF contained insufficient embedded text; routed to OCR fallback.',
    };
  } else if (doc.extractionMethod === 'FAILED') {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Failed',
      timestamp: doc.updatedAt,
      result: 'Text extraction failed. Use Retry text extraction above.',
      errorDetail: 'Apache Tika returned an error for this file.',
    };
  } else {
    tikaStage = {
      id: 'tika',
      stepNumber: 3,
      title: 'Text extraction',
      componentName: 'Apache Tika Server',
      state: 'Awaiting retry',
      timestamp: null,
      result: 'Extraction pending. Click Retry text extraction above to re-run Apache Tika.',
    };
  }

  let ocrStage: TimelineStage;
  if (doc.status === 'REJECTED') {
    ocrStage = {
      id: 'tesseract',
      stepNumber: 4,
      title: 'Optical character recognition',
      componentName: 'Tesseract OCR Server',
      state: 'Skipped',
      timestamp: null,
      result: 'Skipped due to security rejection.',
    };
  } else if (doc.status === 'PENDING_SCAN' || doc.status === 'RECEIVED') {
    ocrStage = {
      id: 'tesseract',
      stepNumber: 4,
      title: 'Optical character recognition',
      componentName: 'Tesseract OCR Server',
      state: 'Queued',
      timestamp: null,
      result: 'Waiting for malware scan clearance.',
    };
  } else if (doc.extractionMethod === 'TESSERACT_OCR') {
    ocrStage = {
      id: 'tesseract',
      stepNumber: 4,
      title: 'Optical character recognition',
      componentName: 'Tesseract OCR Server',
      state: 'Completed',
      timestamp: doc.updatedAt,
      result: 'OCR text extracted via hertzg/tesseract-server.',
    };
  } else if (doc.extractionMethod === 'TIKA') {
    ocrStage = {
      id: 'tesseract',
      stepNumber: 4,
      title: 'Optical character recognition',
      componentName: 'Tesseract OCR Server',
      state: 'Skipped',
      timestamp: null,
      result: isPdf
        ? 'Not needed — digital text already extracted by Apache Tika.'
        : `OCR not required for ${ext} format.`,
    };
  } else if (isImage || isPdf) {
    ocrStage = {
      id: 'tesseract',
      stepNumber: 4,
      title: 'Optical character recognition',
      componentName: 'Tesseract OCR Server',
      state: 'Awaiting retry',
      timestamp: null,
      result: isImage
        ? 'OCR pending. Click Retry text extraction above to run Tesseract OCR.'
        : 'Fallback OCR pending. Click Retry text extraction above if this PDF is scanned.',
    };
  } else {
    ocrStage = {
      id: 'tesseract',
      stepNumber: 4,
      title: 'Optical character recognition',
      componentName: 'Tesseract OCR Server',
      state: 'Skipped',
      timestamp: null,
      result: `OCR not required for ${ext} format.`,
    };
  }

  let completionStage: TimelineStage;
  if (doc.status === 'ACCEPTED') {
    completionStage = {
      id: 'completion',
      stepNumber: 5,
      title: 'Verification and clean storage',
      componentName: 'SDSS Verified Vault',
      state: 'Completed',
      timestamp: doc.updatedAt,
      result: 'Clean file moved out of quarantine and cleared for download.',
    };
  } else if (doc.status === 'REJECTED') {
    completionStage = {
      id: 'completion',
      stepNumber: 5,
      title: 'Verification and clean storage',
      componentName: 'SDSS Verified Vault',
      state: 'Failed',
      timestamp: doc.updatedAt,
      result: 'Document rejected and purged; access permanently blocked.',
      errorDetail: 'Failed malware verification.',
    };
  } else {
    completionStage = {
      id: 'completion',
      stepNumber: 5,
      title: 'Verification and clean storage',
      componentName: 'SDSS Verified Vault',
      state: 'Awaiting retry',
      timestamp: null,
      result: 'Held in quarantine; cannot be promoted or downloaded.',
    };
  }

  let notifyStage: TimelineStage;
  if (doc.notificationStatus === 'SENT') {
    notifyStage = {
      id: 'ntfy',
      stepNumber: 6,
      title: 'Notification dispatch',
      componentName: 'ntfy Notification Broker',
      state: 'Completed',
      timestamp: doc.notificationSentAt ?? doc.updatedAt,
      result:
        doc.status === 'REJECTED'
          ? 'Malware rejection alert published to ntfy.'
          : 'Lifecycle status summary published to ntfy.',
    };
  } else if (doc.notificationStatus === 'FAILED') {
    notifyStage = {
      id: 'ntfy',
      stepNumber: 6,
      title: 'Notification dispatch',
      componentName: 'ntfy Notification Broker',
      state: 'Awaiting retry',
      timestamp: doc.notificationSentAt ?? doc.updatedAt,
      result: 'ntfy delivery failed; administrator can retry from Health & Retries.',
      errorDetail: 'Broker returned an error or timed out.',
    };
  } else {
    notifyStage = {
      id: 'ntfy',
      stepNumber: 6,
      title: 'Notification dispatch',
      componentName: 'ntfy Notification Broker',
      state: 'Skipped',
      timestamp: null,
      result: 'No notification delivery recorded for this document.',
    };
  }

  return [receivedStage, scanStage, tikaStage, ocrStage, completionStage, notifyStage];
}

function StageIcon({ state, dark }: { state: TimelineStageState; dark: boolean }) {
  switch (state) {
    case 'Completed':
      return (
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full border ${
            dark
              ? 'border-emerald-500/40 bg-emerald-500/15 text-[#22c55e]'
              : 'border-emerald-200 bg-emerald-50 text-[#16a34a]'
          }`}
        >
          <CheckCircle size={16} weight="regular" />
        </div>
      );
    case 'Processing':
      return (
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full border ${
            dark
              ? 'border-blue-500/40 bg-blue-500/15 text-[#3b82f6]'
              : 'border-blue-200 bg-blue-50 text-[#2563eb]'
          }`}
        >
          <SpinnerGap size={16} className="animate-spin" />
        </div>
      );
    case 'Failed':
      return (
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full border ${
            dark
              ? 'border-red-500/40 bg-red-500/15 text-[#ef4444]'
              : 'border-red-200 bg-red-50 text-[#dc2626]'
          }`}
        >
          <XCircle size={16} weight="regular" />
        </div>
      );
    case 'Awaiting retry':
      return (
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full border ${
            dark
              ? 'border-amber-500/40 bg-amber-500/15 text-[#f59e0b]'
              : 'border-amber-200 bg-amber-50 text-[#d97706]'
          }`}
        >
          <ArrowsClockwise size={16} weight="regular" />
        </div>
      );
    case 'Skipped':
      return (
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full border ${
            dark
              ? 'border-slate-700 bg-slate-900 text-slate-400'
              : 'border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]'
          }`}
        >
          <MinusCircle size={16} weight="regular" />
        </div>
      );
    default:
      return (
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-full border ${
            dark
              ? 'border-slate-700 bg-slate-900 text-slate-400'
              : 'border-[#e2e8f0] bg-white text-[#64748b]'
          }`}
        >
          <Clock size={16} weight="regular" />
        </div>
      );
  }
}

export function DocumentProcessingTimeline({
  stages,
  theme = 'light',
}: {
  stages: TimelineStage[];
  theme?: 'light' | 'dark';
}) {
  const dark = theme === 'dark';

  return (
    <div className="flow-root">
      <ul className="-mb-6">
        {stages.map((stage, idx) => {
          const isLast = idx === stages.length - 1;
          const lineColor =
            stage.state === 'Completed'
              ? dark
                ? 'bg-emerald-500/40'
                : 'bg-emerald-300'
              : stage.state === 'Failed'
              ? dark
                ? 'bg-red-500/40'
                : 'bg-red-300'
              : dark
              ? 'bg-[#243247]'
              : 'bg-[#e2e8f0]';

          const statePill =
            stage.state === 'Completed'
              ? dark
                ? 'border-emerald-500/30 bg-emerald-500/15 text-[#22c55e]'
                : 'border-emerald-200 bg-emerald-50 text-[#16a34a]'
              : stage.state === 'Failed'
              ? dark
                ? 'border-red-500/30 bg-red-500/15 text-[#ef4444]'
                : 'border-red-200 bg-red-50 text-[#dc2626]'
              : stage.state === 'Awaiting retry'
              ? dark
                ? 'border-amber-500/30 bg-amber-500/15 text-[#f59e0b]'
                : 'border-amber-200 bg-amber-50 text-[#d97706]'
              : dark
              ? 'border-slate-700 bg-[#0b1220] text-slate-300'
              : 'border-[#e2e8f0] bg-white text-[#64748b]';

          return (
            <li key={stage.id} className="relative pb-6">
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-4 top-8 -ml-px h-[calc(100%-2rem)] w-0.5 ${lineColor}`}
                />
              )}
              <div className="relative flex items-start gap-4">
                <div className="relative z-10 shrink-0">
                  <StageIcon state={stage.state} dark={dark} />
                </div>

                <div
                  className={`min-w-0 flex-1 rounded-xl border p-3.5 ${
                    dark
                      ? 'border-slate-800 bg-[#090d16]/75'
                      : 'border-slate-200/90 bg-slate-50/90'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          dark ? 'text-slate-400' : 'text-[#64748b]'
                        }`}
                      >
                        0{stage.stepNumber}
                      </span>
                      <h4 className={`text-sm font-semibold ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
                        {stage.title}
                      </h4>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statePill}`}>
                      {stage.state}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className={dark ? 'font-medium text-[#60a5fa]' : 'font-medium text-[#2563eb]'}>
                      {stage.componentName}
                    </span>
                    <span className={`tabular-nums ${dark ? 'text-slate-400' : 'text-[#64748b]'}`}>
                      {stage.timestamp ? formatDateTime(stage.timestamp) : 'Timestamp pending'}
                    </span>
                  </div>

                  <p className={`mt-2 text-xs leading-5 ${dark ? 'text-slate-300' : 'text-[#334155]'}`}>
                    {stage.result}
                  </p>

                  {stage.errorDetail && (
                    <div
                      className={`mt-2 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                        dark
                          ? 'border-red-500/30 bg-red-500/10 text-red-300'
                          : 'border-red-200 bg-red-50 text-[#dc2626]'
                      }`}
                    >
                      <Warning size={14} className="mt-0.5 shrink-0" />
                      <span>{stage.errorDetail}</span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
