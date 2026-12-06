import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowsClockwise,
  Check,
  Copy,
  DownloadSimple,
  FileText,
  LinkSimple,
  Lock,
  PencilSimple,
  ShieldCheck,
  Trash,
} from "@phosphor-icons/react";

import { listCollections, type CollectionSummary } from "../api/access";
import { ApiError } from "../api/client";

import {
  createDocumentLink,
  deleteDocument,
  deleteDocumentLink,
  downloadDocumentFile,
  formatBytes,
  formatDateTime,
  getDocument,
  listDocumentLinks,
  retryExtractionDocument,
  rescanDocument,
  updateDocument,
  type DocumentLinkRecord,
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
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, isDark } = useTheme();

  const isAdmin = user?.role === "ADMIN";

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [links, setLinks] = useState<DocumentLinkRecord[]>([]);
  const [managedCollections, setManagedCollections] = useState<CollectionSummary[]>([]);
  const [managedCollectionCodes, setManagedCollectionCodes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [rescanning, setRescanning] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Attach-by-reference link form
  const [linkSystemName, setLinkSystemName] = useState("");
  const [linkRecordNumber, setLinkRecordNumber] = useState("");
  const [linkNote, setLinkNote] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [removingLinkId, setRemovingLinkId] = useState<string | null>(null);

  // Collection MANAGE edit / move / delete controls
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDocType, setEditDocType] = useState("");
  const [editExternalRef, setEditExternalRef] = useState("");
  const [editCollectionCode, setEditCollectionCode] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingDoc, setDeletingDoc] = useState(false);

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

    Promise.all([getDocument(id), listDocumentLinks(id)])
      .then(([row, docLinks]) => {
        if (active) {
          setDoc(row);
          setLinks(docLinks);
          setEditTitle(row.title || row.originalFileName);
          setEditDocType(row.documentType || "");
          setEditExternalRef(row.externalReference || "");
          setEditCollectionCode(row.collectionCode || "");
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
        const managed = rows.filter((col) =>
          col.callerPermissions.includes("MANAGE"),
        );
        setManagedCollections(managed);
        setManagedCollectionCodes(new Set(managed.map((col) => col.code)));
      })
      .catch(() => {
        // Ignore; backend enforces rescan authorization regardless
      });
    return () => {
      active = false;
    };
  }, []);

  const canManage = Boolean(
    doc?.collectionCode && managedCollectionCodes.has(doc.collectionCode),
  );

  const canRescan = Boolean(
    doc &&
      doc.status === "PENDING_SCAN" &&
      (isAdmin || canManage),
  );

  async function handleCopyExtractedText() {
    if (!doc?.extractedText) return;
    await navigator.clipboard.writeText(doc.extractedText);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 2000);
  }

  async function handleCreateLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doc || savingLink) return;
    if (!linkSystemName.trim() || !linkRecordNumber.trim()) {
      setActionError("Enter both a system name and a record number.");
      return;
    }

    setSavingLink(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const created = await createDocumentLink(doc.id, {
        systemName: linkSystemName.trim(),
        recordNumber: linkRecordNumber.trim(),
        note: linkNote.trim() || undefined,
      });
      setLinks((prev) => [created, ...prev]);
      setLinkSystemName("");
      setLinkRecordNumber("");
      setLinkNote("");
      setActionNotice(
        `Attached to ${created.systemName} record ${created.recordNumber}.`,
      );
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Unable to attach link.",
      );
    } finally {
      setSavingLink(false);
    }
  }

  async function handleDeleteLink(link: DocumentLinkRecord) {
    if (!doc || removingLinkId) return;
    setRemovingLinkId(link.id);
    setActionError(null);
    setActionNotice(null);
    try {
      await deleteDocumentLink(doc.id, link.id);
      setLinks((prev) => prev.filter((item) => item.id !== link.id));
      setActionNotice(`Removed link to ${link.recordNumber}.`);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Unable to remove link.",
      );
    } finally {
      setRemovingLinkId(null);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doc || !canManage || savingEdit) return;
    setSavingEdit(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated = await updateDocument(doc.id, {
        title: editTitle.trim() || undefined,
        documentType: editDocType,
        externalReference: editExternalRef,
        collectionCode:
          editCollectionCode && editCollectionCode !== doc.collectionCode
            ? editCollectionCode
            : undefined,
      });
      setDoc(updated);
      setEditing(false);
      setActionNotice("Saved document changes.");
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Unable to update document.",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteDocument() {
    if (!doc || !canManage || deletingDoc) return;
    const confirmed = window.confirm(
      `Delete "${doc.title || doc.originalFileName}" (${doc.referenceCode}) permanently? This removes the stored file and all attached links.`,
    );
    if (!confirmed) return;

    setDeletingDoc(true);
    setActionError(null);
    try {
      await deleteDocument(doc.id);
      navigate("/documents", { replace: true });
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Unable to delete document.",
      );
      setDeletingDoc(false);
    }
  }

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

          {doc && canManage && (
            <button
              type="button"
              disabled={busy || deletingDoc}
              onClick={() => {
                setEditing((prev) => !prev);
                setActionError(null);
                setActionNotice(null);
              }}
              className={secondaryBtn}
            >
              <PencilSimple size={15} />
              {editing ? "Close editor" : "Manage"}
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

          {/* Action feedback */}
          {actionNotice && (
            <div
              role="status"
              className={`rounded-lg border px-4 py-3 text-sm ${
                isDark
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {actionNotice}
            </div>
          )}

          {/* Collection MANAGE panel (edit metadata, move between MANAGE collections, or delete) */}
          {editing && canManage && (
            <section className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Manage document</h2>
                  <p className={`mt-1 text-sm ${mutedClass}`}>
                    Edit metadata, move to another collection you manage, or remove this record.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingDoc}
                  onClick={() => void handleDeleteDocument()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  <Trash size={14} />
                  {deletingDoc ? "Deleting..." : "Delete document"}
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-title" className="text-xs font-medium">
                      Document title
                    </label>
                    <input
                      id="edit-title"
                      type="text"
                      maxLength={255}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                        isDark
                          ? "border-slate-700 bg-slate-950 text-slate-100"
                          : "border-slate-300 bg-white text-slate-900"
                      }`}
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-type" className="text-xs font-medium">
                      Document type
                    </label>
                    <input
                      id="edit-type"
                      type="text"
                      maxLength={80}
                      value={editDocType}
                      onChange={(e) => setEditDocType(e.target.value)}
                      placeholder="e.g. CONTRACT, INVOICE"
                      className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                        isDark
                          ? "border-slate-700 bg-slate-950 text-slate-100"
                          : "border-slate-300 bg-white text-slate-900"
                      }`}
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-ref" className="text-xs font-medium">
                      External reference
                    </label>
                    <input
                      id="edit-ref"
                      type="text"
                      maxLength={120}
                      value={editExternalRef}
                      onChange={(e) => setEditExternalRef(e.target.value)}
                      placeholder="Deal, invoice, or PO number"
                      className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                        isDark
                          ? "border-slate-700 bg-slate-950 text-slate-100"
                          : "border-slate-300 bg-white text-slate-900"
                      }`}
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-collection" className="text-xs font-medium">
                      Collection (requires MANAGE on both collections to move)
                    </label>
                    <select
                      id="edit-collection"
                      disabled={doc.status !== "ACCEPTED" || managedCollections.length <= 1}
                      value={editCollectionCode}
                      onChange={(e) => setEditCollectionCode(e.target.value)}
                      className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-60 ${
                        isDark
                          ? "border-slate-700 bg-slate-950 text-slate-100"
                          : "border-slate-300 bg-white text-slate-900"
                      }`}
                    >
                      {managedCollections.map((col) => (
                        <option key={col.id} value={col.code}>
                          {col.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className={secondaryBtn}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className={primaryBtn}
                  >
                    {savingEdit ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </section>
          )}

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

          {/* Linked business records (UC-C: attach by reference without duplicating files) */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Linked business records</h2>
                <p className={`mt-1 text-sm ${mutedClass}`}>
                  Attach this stored document to purchase orders, deals, or invoices by reference without creating a second copy. Links never grant document access.
                </p>
              </div>
              <span className={`text-xs font-medium tabular-nums ${mutedClass}`}>
                {links.length} link{links.length === 1 ? "" : "s"}
              </span>
            </div>

            {links.length === 0 ? (
              <div
                className={`mt-5 rounded-lg border p-4 text-sm ${borderClass} ${mutedClass}`}
              >
                No business records linked yet.
              </div>
            ) : (
              <ul
                className={`mt-5 divide-y rounded-lg border ${borderClass} ${
                  isDark ? "divide-slate-800" : "divide-slate-200"
                }`}
              >
                {links.map((link) => (
                  <li
                    key={link.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <LinkSimple size={15} className={mutedClass} />
                        <span className="font-medium">{link.systemName}</span>
                        <code
                          className={`rounded border px-2 py-0.5 font-mono text-xs ${borderClass}`}
                        >
                          {link.recordNumber}
                        </code>
                      </div>
                      {link.note && (
                        <p className={`mt-1 text-xs ${mutedClass}`}>{link.note}</p>
                      )}
                      <p className={`mt-1 text-xs ${mutedClass}`}>
                        Linked by {link.createdByActor} on {formatDateTime(link.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={removingLinkId === link.id}
                      onClick={() => void handleDeleteLink(link)}
                      className={secondaryBtn}
                    >
                      <Trash size={14} />
                      {removingLinkId === link.id ? "Removing..." : "Remove"}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {doc.status === "ACCEPTED" ? (
              <form
                onSubmit={handleCreateLink}
                className={`mt-5 grid grid-cols-1 gap-3 border-t pt-5 sm:grid-cols-4 sm:items-end ${borderClass}`}
              >
                <div>
                  <label htmlFor="link-system" className="text-xs font-medium">
                    System name
                  </label>
                  <input
                    id="link-system"
                    required
                    maxLength={120}
                    value={linkSystemName}
                    onChange={(e) => setLinkSystemName(e.target.value)}
                    placeholder="Procurement System"
                    className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                      isDark
                        ? "border-slate-700 bg-slate-950 text-slate-100"
                        : "border-slate-300 bg-white text-slate-900"
                    }`}
                  />
                </div>
                <div>
                  <label htmlFor="link-record" className="text-xs font-medium">
                    Record number
                  </label>
                  <input
                    id="link-record"
                    required
                    maxLength={120}
                    value={linkRecordNumber}
                    onChange={(e) => setLinkRecordNumber(e.target.value)}
                    placeholder="PO-2026-114"
                    className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                      isDark
                        ? "border-slate-700 bg-slate-950 text-slate-100"
                        : "border-slate-300 bg-white text-slate-900"
                    }`}
                  />
                </div>
                <div>
                  <label htmlFor="link-note" className="text-xs font-medium">
                    Note (optional)
                  </label>
                  <input
                    id="link-note"
                    maxLength={500}
                    value={linkNote}
                    onChange={(e) => setLinkNote(e.target.value)}
                    placeholder="Supplier invoice attachment"
                    className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
                      isDark
                        ? "border-slate-700 bg-slate-950 text-slate-100"
                        : "border-slate-300 bg-white text-slate-900"
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingLink}
                  className={`${primaryBtn} h-10`}
                >
                  <LinkSimple size={15} />
                  {savingLink ? "Attaching..." : "Attach link"}
                </button>
              </form>
            ) : (
              <p className={`mt-4 text-xs ${mutedClass}`}>
                Business record links can be added once this document passes malware scanning.
              </p>
            )}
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

              <div className="flex items-center gap-2">
                {doc.extractedText && (
                  <button
                    type="button"
                    onClick={() => void handleCopyExtractedText()}
                    className={secondaryBtn}
                  >
                    {copiedText ? <Check size={14} /> : <Copy size={14} />}
                    {copiedText ? "Copied" : "Copy text"}
                  </button>
                )}
                {doc.extractionMethod && (
                  <span
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${borderClass}`}
                  >
                    {doc.extractionMethod}
                  </span>
                )}
              </div>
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
