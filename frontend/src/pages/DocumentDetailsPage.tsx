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
  rescanDocument,
  type DocumentRecord,
} from '../api/documents';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { DocumentProcessingTimeline, buildDocumentTimeline } from '../components/DocumentProcessingTimeline';

export function DocumentDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rescanning, setRescanning] = useState(false);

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

  return (
    <AppShell
      title={doc ? doc.originalFileName : 'Document inspection'}
      description={doc ? `Submission reference ${doc.referenceCode}` : 'Verification timeline and scan record'}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/documents"
            className="sdss-btn-3d-secondary h-10 px-3.5 text-xs"
          >
            <ArrowLeft size={14} />
            Back to documents
          </Link>
          {isAdmin && doc?.status === 'PENDING_SCAN' && (
            <button
              type="button"
              disabled={rescanning}
              onClick={handleRescan}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-[#d97706] hover:bg-amber-100"
            >
              <ArrowsClockwise size={14} className={rescanning ? 'animate-spin' : ''} />
              Retry ClamAV scan
            </button>
          )}
          {doc && (
            <button
              type="button"
              disabled={!doc.downloadable}
              onClick={handleDownload}
              className="sdss-btn-3d h-10 px-4 text-xs disabled:shadow-none disabled:bg-slate-300"
            >
              {doc.downloadable ? <DownloadSimple size={15} /> : <Lock size={15} />}
              {doc.downloadable ? 'Download verified file' : 'Download blocked'}
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-8 text-sm text-[#64748b]">
          Loading document details...
        </div>
      ) : error || !doc ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-[#dc2626]">
          {error ?? 'Document not found'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 lg:col-span-8">
            <h2 className="text-base font-semibold text-[#0f172a]">Document Processing Timeline</h2>
            <p className="mt-1 text-xs text-[#64748b]">
              Verified pipeline status across upload gateway, ClamAV, Apache Tika, Tesseract OCR, and ntfy
            </p>
            <div className="mt-6">
              <DocumentProcessingTimeline stages={buildDocumentTimeline(doc)} />
            </div>
          </section>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#0f172a]">Metadata</h3>
              <dl className="mt-4 space-y-2.5 text-xs">
                <MetaRow label="Reference" value={doc.referenceCode} mono />
                <MetaRow label="Status" value={doc.status} />
                <MetaRow label="Format" value={doc.fileExtension} />
                <MetaRow label="MIME type" value={doc.mimeType} />
                <MetaRow label="Size" value={formatBytes(doc.sizeBytes)} />
                <MetaRow label="Storage zone" value={doc.storageZone} mono />
                <MetaRow label="Submitted" value={formatDateTime(doc.createdAt)} />
                <MetaRow label="Updated" value={formatDateTime(doc.updatedAt)} />
              </dl>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-white p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#0d44e8]" />
                <h3 className="text-sm font-semibold text-[#0f172a]">ClamAV Scan Verdict</h3>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#0f172a]">{doc.scanStatus}</p>
              <p className="mt-1 text-xs leading-5 text-[#64748b]">
                {doc.scanDetails ?? 'No scan details recorded.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-white p-5">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-[#0d44e8]" />
                <h3 className="text-sm font-semibold text-[#0f172a]">Extracted Text and OCR</h3>
              </div>
              {doc.extractedText ? (
                <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs text-[#0f172a]">
                  {doc.extractedText}
                </pre>
              ) : (
                <p className="mt-2 text-xs leading-5 text-[#64748b]">
                  {doc.status === 'REJECTED'
                    ? 'Text extraction was skipped because the file failed malware scanning.'
                    : 'Apache Tika text extraction and Tesseract OCR activate in the next sprint.'}
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}

function MetaRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2 last:border-none last:pb-0">
      <dt className="text-[#64748b]">{label}</dt>
      <dd className={`truncate max-w-[180px] font-medium text-[#0f172a] ${mono ? 'font-mono' : ''}`}>
        {value}
      </dd>
    </div>
  );
}
