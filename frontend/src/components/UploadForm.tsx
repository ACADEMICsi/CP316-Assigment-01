import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle,
  CloudArrowUp,
  FileText,
  ShieldCheck,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  formatBytes,
  uploadDocument,
  type DocumentRecord,
} from '../api/documents';
import { DocumentProcessingTimeline, buildDocumentTimeline } from './DocumentProcessingTimeline';

interface UploadFormProps {
  onUploaded?: (doc: DocumentRecord) => void;
}

export function UploadForm({ onUploaded }: UploadFormProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultDoc, setResultDoc] = useState<DocumentRecord | null>(null);

  function selectFile(file: File | null) {
    setSubmitError(null);
    setResultDoc(null);
    setProgress(0);

    if (!file) {
      setSelectedFile(null);
      setValidationError(null);
      return;
    }

    const parts = file.name.split('.');
    const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
      setSelectedFile(null);
      setValidationError(
        `Unsupported file format ".${ext || 'unknown'}". Allowed formats: PDF, DOCX, TXT, PNG, JPG, JPEG.`
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setValidationError('Selected file is empty (0 bytes).');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setValidationError(
        `File size (${formatBytes(file.size)}) exceeds the 10 MB maximum limit.`
      );
      return;
    }

    setValidationError(null);
    setSelectedFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0] ?? null);
  }

  async function handleSubmit() {
    if (!selectedFile || uploading) return;
    setUploading(true);
    setSubmitError(null);
    setProgress(5);

    try {
      const doc = await uploadDocument(selectedFile, (pct) => setProgress(pct));
      setResultDoc(doc);
      setSelectedFile(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      onUploaded?.(doc);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Unable to upload file right now. Try again shortly.'
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="sdss-launch rounded-xl border border-[#e2e8f0] bg-white p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging
              ? 'border-[#0d44e8] bg-[#eff6ff]'
              : 'border-[#cbd5e1] bg-[#f8fafc] hover:border-[#94a3b8]'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white text-[#0d44e8]">
            <CloudArrowUp size={24} weight="regular" aria-hidden="true" />
          </div>

          <p className="mt-4 text-sm font-semibold text-[#0f172a]">
            Drag and drop a document here, or browse from your computer
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            Allowed formats: <span className="font-medium text-[#0f172a]">PDF, DOCX, TXT, PNG, JPG, JPEG</span> - Maximum size:{' '}
            <span className="font-medium text-[#0f172a]">10 MB</span>
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
            onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="sdss-btn-3d-secondary mt-4 h-9 px-4 text-xs disabled:opacity-50"
          >
            Browse files
          </button>
        </div>

        {validationError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#dc2626]"
          >
            <WarningCircle size={16} className="mt-0.5 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#dc2626]"
          >
            <WarningCircle size={16} className="mt-0.5 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {selectedFile && (
          <div className="mt-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#0d44e8]">
                  <FileText size={20} weight="regular" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0f172a]">{selectedFile.name}</p>
                  <p className="mt-0.5 text-xs text-[#64748b] tabular-nums">
                    {formatBytes(selectedFile.size)} - {selectedFile.type || 'Detected on upload'}
                  </p>
                </div>
              </div>
              {!uploading && (
                <button
                  type="button"
                  onClick={() => selectFile(null)}
                  aria-label="Remove selected file"
                  className="rounded-lg p-1.5 text-[#64748b] hover:bg-white hover:text-[#dc2626]"
                >
                  <Trash size={16} />
                </button>
              )}
            </div>

            {uploading && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-medium text-[#0f172a]">
                  <span>Uploading to quarantine and scanning with ClamAV...</span>
                  <span className="tabular-nums">{progress}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#0d44e8] transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={uploading}
                onClick={handleSubmit}
                className="sdss-btn-3d h-10 px-4 text-xs"
              >
                <ShieldCheck size={16} weight="regular" />
                {uploading ? 'Scanning in quarantine...' : 'Submit for security scan'}
              </button>
            </div>
          </div>
        )}
      </div>

      {resultDoc && (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e2e8f0] pb-4">
            <div className="flex items-start gap-3">
              {resultDoc.status === 'ACCEPTED' ? (
                <CheckCircle size={20} className="mt-0.5 text-[#16a34a]" />
              ) : (
                <WarningCircle
                  size={20}
                  className={`mt-0.5 ${resultDoc.status === 'REJECTED' ? 'text-[#dc2626]' : 'text-[#d97706]'}`}
                />
              )}
              <div>
                <h3 className="text-sm font-semibold text-[#0f172a]">{resultDoc.originalFileName}</h3>
                <p className="mt-0.5 font-mono text-xs text-[#64748b]">
                  {resultDoc.referenceCode} - Status: {resultDoc.status}
                </p>
              </div>
            </div>
            <Link
              to={`/documents/${resultDoc.id}`}
              className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-xs font-semibold text-[#0d44e8] hover:bg-[#f8fafc]"
            >
              Inspect details
            </Link>
          </div>

          <DocumentProcessingTimeline stages={buildDocumentTimeline(resultDoc)} />
        </div>
      )}
    </div>
  );
}
