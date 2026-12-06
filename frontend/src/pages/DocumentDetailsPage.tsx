import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowsClockwise,
  DownloadSimple,
  FileText,
  Lock,
  ShieldCheck,
} from "@phosphor-icons/react";

import { listCollections } from "../api/access";
import { ApiError } from "../api/client";

import {
  downloadDocumentFile,
  formatBytes,
  formatDateTime,
  getDocument,
  retryExtractionDocument,
  rescanDocument,
  type DocumentRecord,
  type DocumentStatus,
} from "../api/documents";

import { useAuth } from "../auth/AuthContext";
import { AppShell } from "../components/AppShell";

import {
  DocumentProcessingTimeline,
  buildDocumentTimeline,
} from "../components/DocumentProcessingTimeline";

import { useTheme } from "../theme/ThemeContext";

const STATUS_LABELS: Record<DocumentStatus, string> = {
  ACCEPTED: "Accepted",
  PENDING_SCAN: "Pending scan",
  REJECTED: "Rejected",
  RECEIVED: "Received",
};

const STATUS_MESSAGES: Record<DocumentStatus, string> = {
  ACCEPTED:
    "This document passed malware scanning and has been moved to the clean vault.",

  PENDING_SCAN:
    "This document remains in quarantine until malware scanning is completed.",

  REJECTED:
    "This document failed malware scanning. The rejected file is not available for download.",

  RECEIVED:
    "This document has been received and is awaiting security verification.",
};

interface MetadataItemProps {
  label: string;
  value?: string | null;
  mono?: boolean;
  isDark: boolean;
}

function MetadataItem({
  label,
  value,
  mono = false,
  isDark,
}: MetadataItemProps) {
  return (
    <div className="min-w-0">
      <dt
        className={`text-xs font-medium ${
          isDark ? "text-slate-400" : "text-slate-500"
        }`}
      >
        {label}
      </dt>

      <dd
        className={`mt-1.5 break-words text-sm ${
          mono ? "break-all font-mono text-xs" : "font-medium"
        }`}
      >
        {value || "Not provided"}
      </dd>
    </div>
  );
}

export function DocumentDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { theme, isDark } = useTheme();

  const isAdmin = user?.role === "ADMIN";

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [managedCollectionCodes, setManagedCollectionCodes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [rescanning, setRescanning] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Load document details
  useEffect(() => {
    if (!id) {
      setError("Document ID is missing.");
      setLoading(false);
      return;
    }

    let active = true;

    setLoading(true);
    setError(null);
    setActionError(null);
    setDoc(null);

    getDocument(id)
      .then((row) => {
        if (active) {
          setDoc(row);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to load document details.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  // Download accepted documents only
  async function handleDownload() {
    if (!doc || downloading) return;

    if (!doc.downloadable || doc.status !== "ACCEPTED") {
      setActionError("This document is not available for download.");
      return;
    }

    setDownloading(true);
    setActionError(null);

    try {
      await downloadDocumentFile(doc.id, doc.originalFileName);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Document download failed.",
      );
    } finally {
      setDownloading(false);
    }
  }

  // Load collections to check whether caller holds MANAGE permission for rescan
  useEffect(() => {
    let active = true;
    listCollections()
      .then((rows) => {
        if (!active) return;
        const codes = new Set<string>();
        rows.forEach((col) => {
          if (col.callerPermissions.includes("MANAGE")) {
            codes.add(col.code);
          }
        });
        setManagedCollectionCodes(codes);
      })
      .catch(() => {
        // Ignore; backend enforces rescan authorization regardless
      });
    return () => {
      active = false;
    };
  }, []);

  const canRescan = Boolean(
    doc &&
      doc.status === "PENDING_SCAN" &&
      (isAdmin ||
        (doc.collectionCode && managedCollectionCodes.has(doc.collectionCode))),
  );

  // Retry malware scanning
  async function handleRescan() {
    if (!doc || !canRescan || rescanning) {
      return;
    }

    setRescanning(true);
    setActionError(null);

    try {
      await rescanDocument(doc.id);

      // Reload through normal backend authorization.
      setRefreshKey((previous) => previous + 1);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Document rescan failed.",
      );
    } finally {
      setRescanning(false);
    }
  }

  // Preserve existing text extraction retry functionality
  async function handleRetryExtraction() {
    if (!doc || extracting || doc.status !== "ACCEPTED") {
      return;
    }

    setExtracting(true);
    setActionError(null);

    try {
      await retryExtractionDocument(doc.id);

      setRefreshKey((previous) => previous + 1);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Text extraction retry failed.",
      );
    } finally {
      setExtracting(false);
    }
  }

  // Theme styles
  const cardClass = `rounded-xl border p-5 sm:p-6 ${
    isDark
      ? "border-slate-800 bg-slate-900 text-slate-100"
      : "border-slate-200 bg-white text-slate-900"
  }`;

  const mutedClass = isDark ? "text-slate-400" : "text-slate-500";

  const borderClass = isDark ? "border-slate-800" : "border-slate-200";

  const secondaryBtn = `inline-flex items-center justify-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    isDark
      ? "border-slate-700 text-slate-200 hover:bg-slate-800"
      : "border-slate-300 text-slate-700 hover:bg-slate-100"
  }`;

  const primaryBtn = `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
    isDark
      ? "bg-slate-100 text-slate-900 hover:bg-white"
      : "bg-slate-900 text-white hover:bg-slate-700"
  }`;

  const statusStyles: Record<DocumentStatus, string> = {
    ACCEPTED: isDark
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
      : "border-emerald-200 bg-emerald-50 text-emerald-700",

    PENDING_SCAN: isDark
      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
      : "border-amber-200 bg-amber-50 text-amber-700",

    REJECTED: isDark
      ? "border-red-500/30 bg-red-500/10 text-red-400"
      : "border-red-200 bg-red-50 text-red-700",

    RECEIVED: isDark
      ? "border-slate-700 bg-slate-800 text-slate-300"
      : "border-slate-200 bg-slate-100 text-slate-600",
  };

  const canDownload = doc?.status === "ACCEPTED" && doc.downloadable;

  const busy = rescanning || extracting || downloading;

  return (
    <AppShell
      eyebrow="Quarantine Inspection Record"
      title={doc ? doc.title || doc.originalFileName : "Document inspection"}
      description={
        doc
          ? `Submission reference ${doc.referenceCode}`
          : "Document metadata and security verification record."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/documents" className={secondaryBtn}>
            <ArrowLeft size={15} />
            Back to documents
          </Link>

          {doc && (
            <button
              type="button"
              disabled={busy || loading}
              onClick={() => setRefreshKey((previous) => previous + 1)}
              className={secondaryBtn}
            >
              <ArrowsClockwise size={15} />
              Refresh
            </button>
          )}

          {canRescan && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRescan()}
              className={secondaryBtn}
            >
              <ArrowsClockwise
                size={15}
                className={rescanning ? "animate-spin" : ""}
              />

              {rescanning ? "Scanning..." : "Retry ClamAV scan"}
            </button>
          )}

          {doc?.status === "ACCEPTED" && doc.extractionMethod === "PENDING" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRetryExtraction()}
              className={secondaryBtn}
            >
              <ArrowsClockwise
                size={15}
                className={extracting ? "animate-spin" : ""}
              />

              {extracting ? "Retrying extraction..." : "Retry text extraction"}
            </button>
          )}

          {doc && (
            <button
              type="button"
              disabled={!canDownload || busy}
              onClick={() => void handleDownload()}
              className={primaryBtn}
            >
              {canDownload ? <DownloadSimple size={16} /> : <Lock size={16} />}

              {downloading
                ? "Downloading..."
                : canDownload
                  ? "Download verified file"
                  : "Download blocked"}
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        /* Loading state */
        <div
          role="status"
          className={`${cardClass} flex items-center gap-3 text-sm ${mutedClass}`}
        >
          <ArrowsClockwise size={20} className="animate-spin" />
          Loading document details...
        </div>
      ) : error || !doc ? (
        /* Error state */
        <div className={`${cardClass} space-y-4`}>
          <p
            role="alert"
            className={`text-sm ${isDark ? "text-red-300" : "text-red-700"}`}
          >
            {error || "Document not found."}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRefreshKey((previous) => previous + 1)}
              className={secondaryBtn}
            >
              Try again
            </button>

            <Link to="/documents" className={secondaryBtn}>
              Back to documents
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Action errors */}
          {actionError && (
            <div
              role="alert"
              className={`rounded-lg border p-4 text-sm ${
                isDark
                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {actionError}
            </div>
          )}

          {/* Document overview */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border ${
                    isDark
                      ? "border-slate-700 bg-slate-950"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <FileText size={25} />
                </div>

                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold">
                    {doc.title || doc.originalFileName}
                  </h2>

                  <p className={`mt-1 break-all text-sm ${mutedClass}`}>
                    {doc.originalFileName}
                  </p>

                  <p className={`mt-1 text-xs ${mutedClass}`}>
                    {formatBytes(doc.sizeBytes)}
                    {" · "}
                    {doc.fileExtension.toUpperCase()}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-medium ${statusStyles[doc.status]}`}
              >
                {STATUS_LABELS[doc.status]}
              </span>
            </div>

            <div
              className={`mt-5 flex items-start gap-3 rounded-lg border p-4 text-sm ${statusStyles[doc.status]}`}
            >
              {doc.status === "ACCEPTED" ? (
                <ShieldCheck size={21} className="shrink-0" />
              ) : (
                <Lock size={21} className="shrink-0" />
              )}

              <div>
                <p className="font-medium">{STATUS_LABELS[doc.status]}</p>

                <p className="mt-1">{STATUS_MESSAGES[doc.status]}</p>
              </div>
            </div>
          </section>

          {/* Metadata and security information */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Document metadata */}
            <section className={cardClass}>
              <h2 className="text-lg font-semibold">Document metadata</h2>

              <p className={`mt-1 text-sm ${mutedClass}`}>
                Collection, ownership and submission information.
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <MetadataItem
                  label="Document title"
                  value={doc.title || doc.originalFileName}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Document type"
                  value={doc.documentType?.replaceAll("_", " ")}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Collection"
                  value={doc.collectionName}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Collection code"
                  value={doc.collectionCode}
                  mono
                  isDark={isDark}
                />

                <MetadataItem
                  label="Submission reference"
                  value={doc.referenceCode}
                  mono
                  isDark={isDark}
                />

                <MetadataItem
                  label="External reference"
                  value={doc.externalReference}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Submitted by"
                  value={doc.ownerName || doc.apiClientName}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Department"
                  value={doc.ownerDepartment}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Source system"
                  value={doc.apiClientName || "Direct user submission"}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Subject user ID"
                  value={doc.subjectUserId}
                  mono
                  isDark={isDark}
                />

                <MetadataItem
                  label="Submitted at"
                  value={formatDateTime(doc.createdAt)}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Last updated"
                  value={formatDateTime(doc.updatedAt)}
                  isDark={isDark}
                />
              </dl>
            </section>

            {/* Security and storage information */}
            <section className={cardClass}>
              <h2 className="text-lg font-semibold">Security and storage</h2>

              <p className={`mt-1 text-sm ${mutedClass}`}>
                Malware verification and secure storage information.
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <MetadataItem
                  label="Document status"
                  value={doc.status}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Malware scan status"
                  value={doc.scanStatus}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Storage zone"
                  value={
                    doc.storageZone === "CLEAN_VAULT"
                      ? "Clean vault"
                      : doc.storageZone === "PURGED"
                        ? "Purged"
                        : "Quarantine"
                  }
                  isDark={isDark}
                />

                <MetadataItem
                  label="Download access"
                  value={canDownload ? "Available" : "Blocked"}
                  isDark={isDark}
                />

                <MetadataItem
                  label="File size"
                  value={formatBytes(doc.sizeBytes)}
                  isDark={isDark}
                />

                <MetadataItem
                  label="MIME type"
                  value={doc.mimeType}
                  isDark={isDark}
                />

                <MetadataItem
                  label="File extension"
                  value={doc.fileExtension}
                  isDark={isDark}
                />

                <MetadataItem
                  label="Extraction method"
                  value={doc.extractionMethod}
                  isDark={isDark}
                />

                <div className="sm:col-span-2">
                  <MetadataItem
                    label="Scan details"
                    value={doc.scanDetails}
                    isDark={isDark}
                  />
                </div>
              </dl>

              {/* SHA-256 checksum */}
              <div className={`mt-6 border-t pt-5 ${borderClass}`}>
                <h3 className="text-sm font-semibold">SHA-256 checksum</h3>

                <p className={`mt-1 text-xs ${mutedClass}`}>
                  Digital fingerprint calculated from the submitted file.
                </p>

                <div
                  className={`mt-3 rounded-lg border p-3 ${
                    isDark
                      ? "border-slate-700 bg-slate-950"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <code className="block break-all text-xs leading-relaxed">
                    {doc.checksum || "Checksum not available"}
                  </code>
                </div>
              </div>
            </section>
          </div>

          {/* Existing processing timeline */}
          <section className={cardClass}>
            <h2 className="text-lg font-semibold">
              Document processing timeline
            </h2>

            <p className={`mb-5 mt-1 text-sm ${mutedClass}`}>
              Follow the document from submission through security verification.
            </p>

            <DocumentProcessingTimeline
              stages={buildDocumentTimeline(doc)}
              theme={theme}
            />
          </section>

          {/* Preserve existing text extraction functionality */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Extracted text</h2>

                <p className={`mt-1 text-sm ${mutedClass}`}>
                  Text extracted from the verified document.
                </p>
              </div>

              {doc.extractionMethod && (
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${borderClass}`}
                >
                  {doc.extractionMethod}
                </span>
              )}
            </div>

            {doc.status !== "ACCEPTED" ? (
              <div
                className={`mt-5 flex items-center gap-2 rounded-lg border p-4 text-sm ${borderClass} ${mutedClass}`}
              >
                <Lock size={18} />
                Extracted text is unavailable until the document passes malware
                scanning.
              </div>
            ) : doc.extractedText ? (
              <pre
                className={`mt-5 max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-lg border p-4 font-mono text-xs leading-relaxed ${
                  isDark
                    ? "border-slate-700 bg-slate-950 text-slate-300"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {doc.extractedText}
              </pre>
            ) : (
              <div
                className={`mt-5 rounded-lg border p-4 text-sm ${borderClass} ${mutedClass}`}
              >
                {doc.extractionMethod === "PENDING"
                  ? "Text extraction is pending."
                  : "No extracted text is available to your account."}
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
