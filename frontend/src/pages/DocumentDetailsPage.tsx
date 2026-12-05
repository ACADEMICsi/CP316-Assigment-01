import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowsClockwise,
  DownloadSimple,
  FileText,
  Lock,
  ShieldCheck,
} from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import {
  downloadDocumentFile,
  formatBytes,
  formatDateTime,
  getDocument,
  retryExtractionDocument,
  rescanDocument,
  type DocumentRecord,
} from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { DocumentProcessingTimeline, buildDocumentTimeline } from '../components/DocumentProcessingTimeline';
import { useTheme } from '../theme/ThemeContext';

export function DocumentDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { theme, isDark } = useTheme();
  const isAdmin = user?.role === 'ADMIN';

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    getDocument(id)
      .then((row) => {
        if (active) {
          setDoc(row);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load document details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleDownload() {
    if (!doc) return;
    try {
      await downloadDocumentFile(doc.id, doc.originalFileName);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Download blocked');
    }
  }

  async function handleRescan() {
    if (!doc) return;
    setRescanning(true);
    try {
      const updated = await rescanDocument(doc.id);
      setDoc(updated);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Rescan failed');
    } finally {
      setRescanning(false);
    }
  }

  async function handleRetryExtraction() {
    if (!doc) return;
    setExtracting(true);
    try {
      setDoc(await retryExtractionDocument(doc.id));
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Text extraction retry failed');
    } finally {
      setExtracting(false);
    }
  }

  const cardClass = isDark ? 'sdss-admin-card' : 'sdss-glass-card';
  const bezelClass = isDark ? 'sdss-admin-bezel' : 'sdss-glass-bezel';
  const secondaryBtn = isDark ? 'sdss-btn-3d-ink' : 'sdss-btn-3d-secondary';

  return (
    <AppShell
      eyebrow="Quarantine Inspection Record"
      title={doc ? doc.originalFileName : 'Document inspection'}
      description={doc ? `Submission reference ${doc.referenceCode}` : 'Verification timeline and scan record'}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/documents" className={`${secondaryBtn} h-10 px-3.5 text-xs`}>
            <ArrowLeft size={14} weight="bold" />
            Back to documents
          </Link>
          {isAdmin && doc?.status === 'PENDING_SCAN' && (
            <button
              type="button"
              disabled={rescanning}
              onClick={handleRescan}
              className="sdss-btn-3d-amber h-10 px-3.5 text-xs"
            >
              <ArrowsClockwise size={14} weight="bold" className={rescanning ? 'animate-spin' : ''} />
              Retry ClamAV scan
            </button>
          )}
          {doc?.status === 'ACCEPTED' && doc.extractionMethod === 'PENDING' && (
            <button
              type="button"
              disabled={extracting}
              onClick={handleRetryExtraction}
              className={`${secondaryBtn} h-10 px-3.5 text-xs`}
            >
              <ArrowsClockwise size={14} className={extracting ? 'animate-spin' : ''} />
              {extracting ? 'Retrying extraction...' : 'Retry text extraction'}
            </button>
          )}
          {doc && (
            <button
              type="button"
              disabled={!doc.downloadable}
              onClick={handleDownload}
              className={
                doc.downloadable
                  ? 'sdss-btn-3d h-10 px-4 text-xs'
                  : `inline-flex h-10 items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold cursor-not-allowed opacity-50 ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-400'
                        : 'border-slate-200 bg-slate-100 text-slate-400'
                    }`
              }
            >
              {doc.downloadable ? <DownloadSimple size={15} weight="bold" /> : <Lock size={15} weight="bold" />}
              {doc.downloadable ? 'Download verified file' : 'Download blocked'}
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className={`${cardClass} p-8 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          Loading document details...
        </div>
      ) : error || !doc ? (
        <div
          className={`rounded-xl border p-6 text-sm ${
            isDark
              ? 'border-red-500/40 bg-red-500/15 text-red-200'
              : 'border-red-200 bg-red-50 text-[#dc2626]'
          }`}
        >
          {error ?? 'Document not found'}
        </div>
      ) : (
        <div className="sdss-launch grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-8">
            <div className={bezelClass}>
              <div className={`${cardClass} p-6`}>
                <h2 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  Document Processing Timeline
                </h2>
                <p className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Verified pipeline status across upload gateway, ClamAV, Apache Tika, Tesseract OCR, and ntfy
                </p>
                <div className="mt-6">
                  <DocumentProcessingTimeline stages={buildDocumentTimeline(doc)} theme={theme} />
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-5 lg:col-span-4">
            <div className={bezelClass}>
              <div className={`${cardClass} p-5`}>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  Metadata
                </h3>
                <dl className="mt-4 space-y-2.5 text-xs">
                  <MetaRow label="Reference" value={doc.referenceCode} mono isDark={isDark} />
                  <MetaRow label="Status" value={doc.status} isDark={isDark} />
                  <MetaRow label="Text extraction" value={doc.extractionMethod ?? 'PENDING'} isDark={isDark} />
                  <MetaRow label="Format" value={doc.fileExtension} isDark={isDark} />
                  <MetaRow label="MIME type" value={doc.mimeType} isDark={isDark} />
                  <MetaRow label="Size" value={formatBytes(doc.sizeBytes)} isDark={isDark} />
                  <MetaRow label="Storage zone" value={doc.storageZone} mono isDark={isDark} />
                  <MetaRow label="Submitted" value={formatDateTime(doc.createdAt)} isDark={isDark} />
                  <MetaRow label="Updated" value={formatDateTime(doc.updatedAt)} isDark={isDark} />
                </dl>
              </div>
            </div>

            <div className={bezelClass}>
              <div className={`${cardClass} p-5`}>
                <div className="flex items-center gap-2">
                  <ShieldCheck size={16} weight="bold" className="text-[#3b82f6]" />
                  <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                    ClamAV Scan Verdict
                  </h3>
                </div>
                <p className={`mt-2 text-xs font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  {doc.scanStatus}
                </p>
                <p className={`mt-1 text-xs leading-5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {doc.scanDetails ?? 'No scan details recorded.'}
                </p>
              </div>
            </div>

            <div className={bezelClass}>
              <div className={`${cardClass} p-5`}>
                <div className="flex items-center gap-2">
                  <FileText size={16} weight="bold" className="text-[#3b82f6]" />
                  <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                    Extracted Text and OCR
                  </h3>
                </div>
                {doc.extractedText ? (
                  <pre
                    className={`mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 text-xs ${
                      isDark
                        ? 'border-slate-800 bg-[#090d16] text-slate-200'
                        : 'border-slate-200 bg-slate-50 text-[#0f172a]'
                    }`}
                  >
                    {doc.extractedText}
                  </pre>
                ) : (
                  <p className={`mt-2 text-xs leading-5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {doc.status === 'REJECTED'
                      ? 'Text extraction was skipped because the file failed malware scanning.'
                      : doc.extractionMethod === 'PENDING'
                        ? 'The file passed its security scan. Text extraction is temporarily unavailable and can be retried when the service is back.'
                        : 'No text was found in this document.'}
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}

function MetaRow({
  label,
  value,
  mono = false,
  isDark,
}: {
  label: string;
  value: string;
  mono?: boolean;
  isDark: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 border-b pb-2 last:border-none last:pb-0 ${
        isDark ? 'border-slate-800/80' : 'border-slate-200/80'
      }`}
    >
      <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>{label}</dt>
      <dd
        className={`max-w-[180px] truncate font-medium ${
          isDark ? 'text-white' : 'text-[#0f172a]'
        } ${mono ? 'font-mono' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
