import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowsClockwise,
  CaretDown,
  CaretUp,
  Check,
  Copy,
  DownloadSimple,
  LinkSimple,
  Lock,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  ShareNetwork,
  ShieldCheck,
  Trash,
} from "@phosphor-icons/react";

import { listCollections, type CollectionSummary } from "../api/access";
import { canManagePeople, listColleagueDirectory, type ColleagueSummary } from "../api/auth";
import { ApiError } from "../api/client";
import {
  createDocumentLink,
  deleteDocument,
  deleteDocumentLink,
  downloadDocumentFile,
  formatBytes,
  formatDateTime,
  getDocument,
  getDocumentLinkOptions,
  listDocumentLinks,
  listDocumentShares,
  rescanDocument,
  retryExtractionDocument,
  revokeDocumentShare,
  shareDocument,
  updateDocument,
  type DocumentLinkRecord,
  type DocumentRecord,
  type DocumentShareRecord,
  type DocumentStatus,
  type LinkOptionsResponse,
} from "../api/documents";

import { useAuth } from "../auth/AuthContext";
import { AppShell } from "../components/AppShell";
import { ColleaguePicker } from "../components/ColleaguePicker";
import { SearchableComboInput, type ComboOption } from "../components/SearchableComboInput";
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

const STATUS_STYLES_LIGHT: Record<DocumentStatus, string> = {
  ACCEPTED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  PENDING_SCAN: "border-amber-200 bg-amber-50 text-amber-800",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
  RECEIVED: "border-[#e5e7eb] bg-[#faf9f7] text-[#484848]",
};

const STATUS_STYLES_DARK: Record<DocumentStatus, string> = {
  ACCEPTED: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  PENDING_SCAN: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  REJECTED: "border-red-500/35 bg-red-500/15 text-red-300",
  RECEIVED: "border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]",
};

const DOCUMENT_TYPES = [
  { value: "", label: "Unspecified" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INVOICE", label: "Invoice" },
  { value: "PURCHASE_ORDER", label: "Purchase Order" },
  { value: "TENDER", label: "Tender" },
  { value: "HR_LETTER", label: "HR Letter" },
  { value: "SITE_DOCUMENT", label: "Site Document" },
  { value: "OTHER", label: "Other" },
];

export function DocumentDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, isDark } = useTheme();

  const isAdmin = user?.role === "ADMIN";

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [links, setLinks] = useState<DocumentLinkRecord[]>([]);
  const [shares, setShares] = useState<DocumentShareRecord[]>([]);
  const [colleagues, setColleagues] = useState<ColleagueSummary[]>([]);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState<ColleagueSummary | null>(null);
  const [shareNote, setShareNote] = useState("");
  const [shareExpiresDate, setShareExpiresDate] = useState("");
  const [savingShare, setSavingShare] = useState(false);
  const [revokingShareId, setRevokingShareId] = useState<string | null>(null);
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
  const [copiedExtRef, setCopiedExtRef] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [linkOptions, setLinkOptions] = useState<LinkOptionsResponse>({ systems: [], records: [] });

  const [showLinkForm, setShowLinkForm] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);

  const [linkSystemName, setLinkSystemName] = useState("");
  const [linkRecordNumber, setLinkRecordNumber] = useState("");
  const [linkNote, setLinkNote] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [removingLinkId, setRemovingLinkId] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDocType, setEditDocType] = useState("");
  const [editExternalRef, setEditExternalRef] = useState("");
  const [editCollectionCode, setEditCollectionCode] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingDoc, setDeletingDoc] = useState(false);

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

    Promise.all([getDocument(id), listDocumentLinks(id), listDocumentShares(id)])
      .then(([row, docLinks, docShares]) => {
        if (active) {
          setDoc(row);
          setLinks(docLinks);
          setShares(docShares);
          setEditTitle(row.title || row.originalFileName);
          setEditDocType(row.documentType || "");
          setEditExternalRef(row.externalReference || "");
          setEditCollectionCode(row.collectionCode || "");
          getDocumentLinkOptions(row.collectionId)
            .then((opts) => {
              if (active) setLinkOptions(opts);
            })
            .catch(() => {
              // Non-critical fallback: manual entry still works
            });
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
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, refreshKey]);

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
        // Backend enforces authorization
      });
    listColleagueDirectory()
      .then((people) => {
        if (active) setColleagues(people);
      })
      .catch(() => {
        // Non-critical if directory unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const incomingShare = shares.find((s) => s.recipientUserId === user?.id);

  async function handleShareSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doc || !selectedRecipient || savingShare) return;
    setSavingShare(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const expiresAt = shareExpiresDate
        ? new Date(`${shareExpiresDate}T23:59:59Z`).toISOString()
        : null;
      const created = await shareDocument(doc.id, {
        recipientUserId: selectedRecipient.id,
        note: shareNote.trim() || undefined,
        expiresAt,
      });
      setShares((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      setSelectedRecipient(null);
      setShareNote("");
      setShareExpiresDate("");
      setActionNotice(
        `Shared with ${created.recipientName}${created.recipientDepartment ? ` (${created.recipientDepartment})` : ""} and sent a notification.`
      );
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : "Unable to share document.");
    } finally {
      setSavingShare(false);
    }
  }

  async function handleRevokeShare(share: DocumentShareRecord) {
    if (!doc || revokingShareId) return;
    setRevokingShareId(share.id);
    setActionError(null);
    setActionNotice(null);
    try {
      await revokeDocumentShare(doc.id, share.id);
      setShares((prev) => prev.filter((s) => s.id !== share.id));
      setActionNotice(`Revoked file access for ${share.recipientName}.`);
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : "Unable to revoke share.");
    } finally {
      setRevokingShareId(null);
    }
  }

  const canManage = Boolean(
    doc?.collectionCode && managedCollectionCodes.has(doc.collectionCode),
  );

  const canRescan = Boolean(
    doc && doc.status === "PENDING_SCAN" && (isAdmin || canManage),
  );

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

  async function handleCopyExtractedText() {
    if (!doc?.extractedText) return;
    await navigator.clipboard.writeText(doc.extractedText);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 2000);
  }

  async function handleCopyExternalRef() {
    if (!doc?.externalReference) return;
    await navigator.clipboard.writeText(doc.externalReference);
    setCopiedExtRef(true);
    window.setTimeout(() => setCopiedExtRef(false), 2000);
  }

  const systemComboOptions: ComboOption[] = linkOptions.systems.map((sys) => ({
    value: sys.name,
    label: sys.name,
    subtitle: sys.departmentName
      ? `${sys.departmentName}${sys.registered ? " - Registered system" : ""}`
      : sys.registered
      ? "Registered external system"
      : "Previously linked system",
    badge: sys.connectedToCollection ? "Connected" : sys.registered ? "Registered" : null,
    badgeTone: sys.connectedToCollection ? "emerald" : "neutral",
  }));

  const recordComboOptions: ComboOption[] = linkOptions.records.map((rec) => ({
    value: rec.recordNumber,
    label: rec.recordNumber,
    subtitle: [rec.documentTitle, rec.collectionName, rec.systemName].filter(Boolean).join(" - "),
    badge: rec.sharedWithMe ? "Shared with you" : null,
    badgeTone: "neutral",
    meta: rec.systemName,
  }));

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
      setShowLinkForm(false);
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

  async function handleRescan() {
    if (!doc || !canRescan || rescanning) return;
    setRescanning(true);
    setActionError(null);
    try {
      await rescanDocument(doc.id);
      setRefreshKey((previous) => previous + 1);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Document rescan failed.",
      );
    } finally {
      setRescanning(false);
    }
  }

  async function handleRetryExtraction() {
    if (!doc || extracting || doc.status !== "ACCEPTED") return;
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

  const surface = isDark
    ? "border-[#262626] bg-[#141414] text-[#fafafa]"
    : "border-[#ebebeb] bg-white text-[#222222]";
  const insetBox = isDark
    ? "border-[#2a2a2a] bg-[#0e0e0e] text-[#f4f4f5]"
    : "border-[#ebebeb] bg-[#faf9f7] text-[#222222]";
  const primaryText = isDark ? "text-white" : "text-[#222222]";
  const mutedText = isDark ? "text-[#a1a1aa]" : "text-[#6a6a6a]";
  const divider = isDark ? "border-[#262626]" : "border-[#ebebeb]";
  const divideY = isDark ? "divide-[#262626]" : "divide-[#ebebeb]";
  const statusStyles = isDark ? STATUS_STYLES_DARK : STATUS_STYLES_LIGHT;

  const inputClass = isDark
    ? "mt-1 h-9 w-full rounded-lg border border-[#333333] bg-[#0e0e0e] px-3 text-sm text-white placeholder:text-[#71717a] outline-none focus:border-[#a1a1aa]"
    : "mt-1 h-9 w-full rounded-lg border border-[#d4d4d4] bg-white px-3 text-sm text-[#222222] outline-none focus:border-[#111827]";

  const secondaryBtn = isDark
    ? "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#333333] bg-[#1c1c1c] px-3 text-xs font-medium text-[#f4f4f5] transition-colors hover:border-[#52525b] hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
    : "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#dddddd] bg-white px-3 text-xs font-medium text-[#222222] transition-colors hover:border-[#222222] hover:bg-[#faf9f7] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer";

  const extractionMethodLabel =
    doc?.extractionMethod === "TIKA"
      ? "Digital text"
      : doc?.extractionMethod === "TESSERACT_OCR"
        ? "OCR text"
        : doc?.extractionMethod === "PENDING"
          ? "Pending"
          : doc?.extractionMethod === "FAILED"
            ? "Failed"
            : null;

  const timelineStages = doc ? buildDocumentTimeline(doc) : [];
  const completedStages = timelineStages.filter(
    (s) => s.state === "Completed" || s.state === "Skipped",
  ).length;

  return (
    <AppShell
      title={doc ? doc.title || doc.originalFileName : "Document details"}
      description={
        doc
          ? `${doc.collectionName || "Library"} - ${doc.referenceCode}`
          : "Inspect extracted text, key metadata, and verification status."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/documents" className={`${secondaryBtn} no-underline`}>
            <ArrowLeft size={14} aria-hidden="true" />
            Documents
          </Link>

          {doc && (
            <>
              <span
                className={`inline-flex h-9 items-center rounded-lg border px-3 text-xs font-medium ${statusStyles[doc.status]}`}
              >
                {STATUS_LABELS[doc.status]}
              </span>

              {canRescan && (
                <button
                  type="button"
                  disabled={rescanning}
                  onClick={() => void handleRescan()}
                  className={secondaryBtn}
                >
                  <ArrowsClockwise
                    size={14}
                    className={rescanning ? "animate-spin" : ""}
                    aria-hidden="true"
                  />
                  {rescanning ? "Scanning..." : "Rescan"}
                </button>
              )}

              {doc.status === "ACCEPTED" && (
                <button
                  type="button"
                  onClick={() => setShowSharePanel((v) => !v)}
                  className={secondaryBtn}
                >
                  <ShareNetwork size={14} aria-hidden="true" />
                  {showSharePanel ? "Close share" : `Share${shares.length > 0 ? ` (${shares.length})` : ""}`}
                </button>
              )}

              {canManage && (
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className={secondaryBtn}
                >
                  <PencilSimple size={14} aria-hidden="true" />
                  {editing ? "Close edit" : "Edit"}
                </button>
              )}

              <button
                type="button"
                disabled={!doc.downloadable || doc.status !== "ACCEPTED" || downloading}
                onClick={() => void handleDownload()}
                className="sdss-btn-3d h-9 px-4 text-xs"
              >
                {doc.downloadable && doc.status === "ACCEPTED" ? (
                  <DownloadSimple size={15} aria-hidden="true" />
                ) : (
                  <Lock size={14} aria-hidden="true" />
                )}
                {downloading ? "Downloading..." : "Download"}
              </button>
            </>
          )}
        </div>
      }
    >
      {loading ? (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-xl border p-8 text-sm ${surface} ${mutedText}`}
        >
          <ArrowsClockwise size={17} className="animate-spin" aria-hidden="true" />
          Loading document...
        </div>
      ) : error || !doc ? (
        <div className={`space-y-4 rounded-xl border p-8 text-center ${surface}`}>
          <p role="alert" className={`text-sm font-medium ${primaryText}`}>
            {error || "Document not found."}
          </p>
          <Link to="/documents" className="sdss-btn-3d-secondary inline-flex h-9 px-4 text-xs no-underline">
            <ArrowLeft size={14} aria-hidden="true" />
            Back to documents
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {actionError && (
            <div
              role="alert"
              className={`rounded-xl border px-4 py-3 text-sm ${
                isDark
                  ? "border-red-500/35 bg-red-500/15 text-red-300"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {actionError}
            </div>
          )}

          {actionNotice && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                isDark
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {actionNotice}
            </div>
          )}

          {incomingShare && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${
                isDark
                  ? "border-[#333333] bg-[#1a1a1a] text-[#e4e4e7]"
                  : "border-[#d4d4d4] bg-[#faf9f7] text-[#222222]"
              }`}
            >
              <span>
                Shared with you by{" "}
                <strong>{incomingShare.sharedByName}</strong>
                {incomingShare.sharedByDepartment ? ` (${incomingShare.sharedByDepartment})` : ""}
                {incomingShare.note ? ` - "${incomingShare.note}"` : ""}
              </span>
              <span className={mutedText}>
                Shared {formatDateTime(incomingShare.createdAt)}
              </span>
            </div>
          )}

          {showSharePanel && doc.status === "ACCEPTED" && (
            <section
              className={`rounded-xl border p-5 space-y-4 ${
                isDark ? "border-[#52525b] bg-[#141414]" : "border-[#222222] bg-white"
              }`}
            >
              <div className={`border-b pb-3 ${divider}`}>
                <h2 className={`text-sm font-semibold ${primaryText}`}>
                  Send file to a colleague
                </h2>
                <p className={`mt-0.5 text-xs ${mutedText}`}>
                  Grants direct view and download access to this file (even across departments) and sends a private browser popup notification via ntfy.
                </p>
              </div>

              <form onSubmit={handleShareSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="share-recipient" className={`text-xs font-medium ${primaryText}`}>
                    Colleague
                  </label>
                  <ColleaguePicker
                    colleagues={colleagues}
                    selected={selectedRecipient}
                    onSelect={setSelectedRecipient}
                    canSeeAllDepartments={canManagePeople(user)}
                  />
                </div>

                <div>
                  <label htmlFor="share-expires" className={`text-xs font-medium ${primaryText}`}>
                    End date (optional)
                  </label>
                  <input
                    id="share-expires"
                    type="date"
                    value={shareExpiresDate}
                    onChange={(e) => setShareExpiresDate(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="share-note" className={`text-xs font-medium ${primaryText}`}>
                    Note (optional)
                  </label>
                  <input
                    id="share-note"
                    type="text"
                    value={shareNote}
                    onChange={(e) => setShareNote(e.target.value)}
                    placeholder="e.g. Sharing signed invoice for finance verification"
                    className={inputClass}
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingShare || !selectedRecipient}
                    className="sdss-btn-3d h-9 w-full px-4 text-xs"
                  >
                    <PaperPlaneTilt size={14} aria-hidden="true" />
                    {savingShare ? "Sharing..." : "Share & notify"}
                  </button>
                </div>
              </form>

              {shares.length > 0 && (
                <div className={`border-t pt-3 ${divider}`}>
                  <p className={`mb-2 text-xs font-semibold ${primaryText}`}>
                    People with direct access ({shares.length})
                  </p>
                  <ul className={`divide-y ${divideY}`}>
                    {shares.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                        <div>
                          <span className={`font-medium ${primaryText}`}>{s.recipientName}</span>
                          {s.recipientDepartment && (
                            <span className={`ml-1.5 ${mutedText}`}>({s.recipientDepartment})</span>
                          )}
                          <span className={`ml-2 ${mutedText}`}>
                            shared by {s.sharedByName}
                            {s.expiresAt ? ` - until ${formatDateTime(s.expiresAt)}` : ""}
                          </span>
                          {s.note && <p className={`mt-0.5 ${mutedText}`}>"{s.note}"</p>}
                        </div>
                        {s.callerCanRevoke && (
                          <button
                            type="button"
                            disabled={revokingShareId === s.id}
                            onClick={() => void handleRevokeShare(s)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium cursor-pointer disabled:opacity-50 ${
                              isDark
                                ? "border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25"
                                : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                            }`}
                          >
                            <Trash size={12} />
                            Revoke
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* 1. Compact Summary Metadata Strip */}
          <section className={`rounded-xl border px-5 py-4 ${surface}`}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
              <div className="min-w-0">
                <dt className={`text-[11px] font-medium ${mutedText}`}>Collection</dt>
                <dd className={`mt-0.5 truncate text-sm font-semibold ${primaryText}`}>
                  {doc.collectionName || "Not assigned"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className={`text-[11px] font-medium ${mutedText}`}>Reference</dt>
                <dd className={`mt-0.5 truncate font-mono text-xs font-medium ${primaryText}`}>
                  {doc.referenceCode}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className={`text-[11px] font-medium ${mutedText}`}>Record ID / External ref</dt>
                <dd className="mt-0.5 flex items-center gap-1.5">
                  <span className={`truncate font-mono text-xs font-medium ${primaryText}`} title={doc.externalReference || ""}>
                    {doc.externalReference || "-"}
                  </span>
                  {doc.externalReference && (
                    <button
                      type="button"
                      onClick={() => void handleCopyExternalRef()}
                      title="Copy record ID"
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                        isDark
                          ? "border-[#333333] bg-[#1c1c1c] text-[#a1a1aa] hover:text-white"
                          : "border-[#e5e7eb] bg-[#faf9f7] text-[#6a6a6a] hover:text-[#111827]"
                      }`}
                    >
                      {copiedExtRef ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  )}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className={`text-[11px] font-medium ${mutedText}`}>Submitted by</dt>
                <dd className={`mt-0.5 truncate text-sm font-medium ${primaryText}`}>
                  {doc.ownerName || doc.apiClientName || "-"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className={`text-[11px] font-medium ${mutedText}`}>File</dt>
                <dd className={`mt-0.5 truncate text-sm font-medium tabular-nums ${primaryText}`}>
                  {doc.fileExtension || "FILE"} ({formatBytes(doc.sizeBytes)})
                </dd>
              </div>
            </dl>
          </section>

          {/* Inline Edit Panel */}
          {editing && canManage && (
            <section
              className={`rounded-xl border p-5 ${
                isDark ? "border-[#52525b] bg-[#141414]" : "border-[#222222] bg-white"
              }`}
            >
              <div className={`flex items-center justify-between gap-3 border-b pb-3 ${divider}`}>
                <h2 className={`text-sm font-semibold ${primaryText}`}>
                  Edit metadata or move collection
                </h2>
                <button
                  type="button"
                  disabled={deletingDoc}
                  onClick={() => void handleDeleteDocument()}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 ${
                    isDark
                      ? "border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25"
                      : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  }`}
                >
                  <Trash size={13} aria-hidden="true" />
                  {deletingDoc ? "Deleting..." : "Delete document"}
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-title" className={`text-xs font-medium ${primaryText}`}>
                    Title
                  </label>
                  <input
                    id="edit-title"
                    type="text"
                    maxLength={255}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="edit-type" className={`text-xs font-medium ${primaryText}`}>
                    Document type
                  </label>
                  <select
                    id="edit-type"
                    value={editDocType}
                    onChange={(e) => setEditDocType(e.target.value)}
                    className={inputClass}
                  >
                    {DOCUMENT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-ref" className={`text-xs font-medium ${primaryText}`}>
                    External reference
                  </label>
                  <input
                    id="edit-ref"
                    type="text"
                    maxLength={120}
                    value={editExternalRef}
                    onChange={(e) => setEditExternalRef(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="edit-collection" className={`text-xs font-medium ${primaryText}`}>
                    Collection
                  </label>
                  <select
                    id="edit-collection"
                    value={editCollectionCode}
                    onChange={(e) => setEditCollectionCode(e.target.value)}
                    className={inputClass}
                  >
                    {managedCollections.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 sm:col-span-2">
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
                    className="sdss-btn-3d h-9 px-4 text-xs"
                  >
                    {savingEdit ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* 2. Extracted Text Hero Card */}
          <section className={`rounded-xl border ${surface}`}>
            <div className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${divider}`}>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className={`text-sm font-semibold ${primaryText}`}>Extracted text</h2>
                {extractionMethodLabel && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      isDark
                        ? "border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]"
                        : "border-[#e5e7eb] bg-[#faf9f7] text-[#484848]"
                    }`}
                  >
                    {extractionMethodLabel}
                  </span>
                )}
                {doc.extractedText && (
                  <span className={`text-xs tabular-nums ${mutedText}`}>
                    {doc.extractedText.length.toLocaleString()} chars
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {doc.extractedText && (
                  <button
                    type="button"
                    onClick={() => void handleCopyExtractedText()}
                    className={secondaryBtn}
                  >
                    {copiedText ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy size={13} aria-hidden="true" />
                        Copy text
                      </>
                    )}
                  </button>
                )}

                {doc.status === "ACCEPTED" && (
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() => void handleRetryExtraction()}
                    className={secondaryBtn}
                  >
                    <ArrowsClockwise
                      size={13}
                      className={extracting ? "animate-spin" : ""}
                      aria-hidden="true"
                    />
                    {extracting ? "Extracting..." : "Retry extraction"}
                  </button>
                )}
              </div>
            </div>

            <div className="p-5">
              {doc.status !== "ACCEPTED" ? (
                <p className={`text-sm ${mutedText}`}>
                  {doc.status === "REJECTED"
                    ? "Text extraction was skipped because malware scanning rejected this file."
                    : "Text will be extracted automatically once malware scanning completes."}
                </p>
              ) : doc.extractedText && doc.extractedText.trim().length > 0 ? (
                <div
                  className={`max-h-[360px] overflow-y-auto rounded-lg border p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap ${insetBox}`}
                >
                  {doc.extractedText}
                </div>
              ) : (
                <p className={`text-sm ${mutedText}`}>
                  No readable text has been extracted yet. Click Retry extraction above to re-run text indexing or OCR.
                </p>
              )}
            </div>
          </section>

          {/* 3. Below the Fold: Links & File Details */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className={`rounded-xl border p-5 lg:col-span-6 ${surface}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <LinkSimple size={16} className={mutedText} aria-hidden="true" />
                  <h2 className={`text-sm font-semibold ${primaryText}`}>
                    Linked business records ({links.length})
                  </h2>
                </div>

                {doc.status === "ACCEPTED" && (
                  <button
                    type="button"
                    onClick={() => setShowLinkForm((v) => !v)}
                    className={secondaryBtn}
                  >
                    <Plus size={13} aria-hidden="true" />
                    {showLinkForm ? "Cancel" : "Attach link"}
                  </button>
                )}
              </div>

              {showLinkForm && doc.status === "ACCEPTED" && (
                <form
                  onSubmit={handleCreateLink}
                  className={`mt-4 space-y-3 rounded-xl border p-4 ${insetBox}`}
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="link-system" className={`text-xs font-medium ${primaryText}`}>
                        System name *
                      </label>
                      <SearchableComboInput
                        id="link-system"
                        required
                        value={linkSystemName}
                        onChange={setLinkSystemName}
                        options={systemComboOptions}
                        placeholder="Search registered systems or type name..."
                        emptyMessage="No registered systems match. Type any system name to link."
                      />
                    </div>
                    <div>
                      <label htmlFor="link-record" className={`text-xs font-medium ${primaryText}`}>
                        Record number *
                      </label>
                      <SearchableComboInput
                        id="link-record"
                        required
                        mono
                        value={linkRecordNumber}
                        onChange={setLinkRecordNumber}
                        onSelectOption={(opt) => {
                          if (!linkSystemName.trim() && opt.meta) {
                            setLinkSystemName(opt.meta);
                          }
                        }}
                        options={recordComboOptions}
                        placeholder="Search department/shared records or type ID..."
                        emptyMessage="No matching record IDs. Enter a new record number."
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="link-note" className={`text-xs font-medium ${primaryText}`}>
                      Note (optional)
                    </label>
                    <input
                      id="link-note"
                      type="text"
                      value={linkNote}
                      onChange={(e) => setLinkNote(e.target.value)}
                      placeholder="Short context for this link"
                      className={inputClass}
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingLink}
                      className="sdss-btn-3d h-9 px-4 text-xs"
                    >
                      {savingLink ? "Attaching..." : "Save link"}
                    </button>
                  </div>
                </form>
              )}

              {links.length === 0 ? (
                <p className={`mt-4 text-xs ${mutedText}`}>
                  No external business records attached yet.
                </p>
              ) : (
                <ul className={`mt-4 divide-y ${divideY}`}>
                  {links.map((link) => (
                    <li
                      key={link.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${primaryText}`}>
                          {link.systemName}{" "}
                          <span className={`font-mono font-medium ${mutedText}`}>
                            {link.recordNumber}
                          </span>
                        </p>
                        {link.note && (
                          <p className={`mt-0.5 text-xs ${isDark ? "text-[#d4d4d8]" : "text-[#595959]"}`}>
                            {link.note}
                          </p>
                        )}
                        <p className={`mt-1 text-[11px] ${mutedText}`}>
                          Linked by {link.createdByActor} on {formatDateTime(link.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={removingLinkId === link.id}
                        onClick={() => void handleDeleteLink(link)}
                        aria-label={`Remove link ${link.recordNumber}`}
                        className={`rounded-md p-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
                          isDark
                            ? "text-[#a1a1aa] hover:bg-red-500/15 hover:text-red-400"
                            : "text-[#6a6a6a] hover:bg-red-50 hover:text-red-700"
                        }`}
                      >
                        <Trash size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={`rounded-xl border p-5 lg:col-span-6 ${surface}`}>
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className={mutedText} aria-hidden="true" />
                <h2 className={`text-sm font-semibold ${primaryText}`}>File and security details</h2>
              </div>

              <dl className={`mt-4 divide-y text-xs ${divideY}`}>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className={mutedText}>Original file name</dt>
                  <dd className={`max-w-[60%] truncate font-medium ${primaryText}`} title={doc.originalFileName}>
                    {doc.originalFileName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className={mutedText}>Document type</dt>
                  <dd className={`font-medium ${primaryText}`}>
                    {doc.documentType ? doc.documentType.replaceAll("_", " ") : "Unspecified"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className={mutedText}>Submitted on</dt>
                  <dd className={`font-medium tabular-nums ${primaryText}`}>
                    {formatDateTime(doc.createdAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className={mutedText}>Storage zone</dt>
                  <dd className={`font-medium ${primaryText}`}>
                    {doc.storageZone === "CLEAN_VAULT"
                      ? "Verified clean vault"
                      : doc.storageZone === "PURGED"
                        ? "Purged after rejection"
                        : "Quarantine"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className={mutedText}>Malware scan</dt>
                  <dd className={`font-medium ${primaryText}`}>{doc.scanStatus.replaceAll("_", " ")}</dd>
                </div>
                <div className="py-2.5">
                  <dt className={mutedText}>SHA-256 checksum</dt>
                  <dd className={`mt-1 break-all font-mono text-[11px] ${mutedText}`}>
                    {doc.checksum || "Not available"}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* 4. Collapsible Processing Timeline */}
          <section className={`rounded-xl border ${surface}`}>
            <button
              type="button"
              onClick={() => setShowTimeline((v) => !v)}
              aria-expanded={showTimeline}
              className={`flex w-full items-center justify-between gap-3 rounded-xl px-5 py-4 text-left transition-colors cursor-pointer ${
                isDark ? "hover:bg-[#1c1c1c]" : "hover:bg-[#faf9f7]"
              }`}
            >
              <div>
                <h2 className={`text-sm font-semibold ${primaryText}`}>Verification timeline</h2>
                <p className={`mt-0.5 text-xs ${mutedText}`}>
                  {completedStages} of {timelineStages.length} verification steps completed
                </p>
              </div>
              <span className={`inline-flex items-center gap-1 text-xs font-medium ${isDark ? "text-[#d4d4d8]" : "text-[#484848]"}`}>
                {showTimeline ? "Hide timeline" : "Show timeline"}
                {showTimeline ? <CaretUp size={14} /> : <CaretDown size={14} />}
              </span>
            </button>

            {showTimeline && (
              <div className={`border-t p-5 ${divider}`}>
                <DocumentProcessingTimeline stages={timelineStages} theme={theme} />
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
