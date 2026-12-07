import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowsClockwise,
  ArrowsDownUp,
  DownloadSimple,
  Eye,
  FileText,
  MagnifyingGlass,
} from "@phosphor-icons/react";

import { listCollections, type CollectionSummary } from "../api/access";
import { ApiError } from "../api/client";

import {
  downloadDocumentFile,
  formatBytes,
  formatDateTime,
  listDocuments,
  rescanDocument,
  type DocumentRecord,
  type DocumentStatus,
} from "../api/documents";

import { useAuth } from "../auth/AuthContext";
import { AppShell } from "../components/AppShell";
import { UploadForm } from "../components/UploadForm";
import { useTheme } from "../theme/ThemeContext";

const STATUS_BADGE_DARK: Record<DocumentStatus, string> = {
  ACCEPTED: "border-emerald-500/35 bg-emerald-500/10 text-emerald-400",
  PENDING_SCAN: "border-amber-500/35 bg-amber-500/10 text-amber-400",
  REJECTED: "border-red-500/35 bg-red-500/10 text-red-400",
  RECEIVED: "border-slate-700 bg-slate-800 text-slate-300",
};

const STATUS_BADGE_LIGHT: Record<DocumentStatus, string> = {
  ACCEPTED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  PENDING_SCAN: "border-amber-200 bg-amber-50 text-amber-700",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
  RECEIVED: "border-slate-200 bg-slate-100 text-slate-600",
};

type SortKey = "createdAt" | "originalFileName" | "sizeBytes" | "status";

export function DocumentsPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();

  const isAdmin = user?.role === "ADMIN";

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rescanningId, setRescanningId] = useState<string | null>(null);

  // Search and filters (delegated to backend SQL-enforced AccessPolicy query)
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [externalRefFilter, setExternalRefFilter] = useState("");
  const [debouncedExternalRef, setDebouncedExternalRef] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | "">("");

  // Sorting
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortAsc, setSortAsc] = useState(false);

  // Debounce search text and reference filter before querying the backend
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setDebouncedExternalRef(externalRefFilter.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, externalRefFilter]);

  // Load accessible collections once for filter options and MANAGE rescan permissions
  useEffect(() => {
    let active = true;
    listCollections()
      .then((rows) => {
        if (active) setCollections(rows);
      })
      .catch(() => {
        // Collection filter falls back to collections present in returned documents
      });
    return () => {
      active = false;
    };
  }, []);

  const managedCollectionCodes = useMemo(() => {
    const codes = new Set<string>();
    collections.forEach((col) => {
      if (col.callerPermissions.includes("MANAGE")) {
        codes.add(col.code);
      }
    });
    return codes;
  }, [collections]);

  // Load documents from the backend with SQL-level filtering
  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const rows = await listDocuments({
        q: debouncedSearch || undefined,
        externalReference: debouncedExternalRef || undefined,
        collection: collectionFilter || undefined,
        status: statusFilter || undefined,
      });
      setDocuments(rows);
    } catch (err: unknown) {
      setError(
        err instanceof ApiError ? err.message : "Unable to load documents.",
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, debouncedExternalRef, collectionFilter, statusFilter]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  // Collections available to the user
  const collectionOptions = useMemo(() => {
    const options = new Map<string, string>();

    collections.forEach((col) => {
      if (col.callerPermissions.length > 0) {
        options.set(col.code, col.name);
      }
    });

    documents.forEach((doc) => {
      if (doc.collectionCode) {
        options.set(
          doc.collectionCode,
          doc.collectionName || doc.collectionCode,
        );
      }
    });

    return Array.from(options.entries()).sort((a, b) =>
      a[1].localeCompare(b[1]),
    );
  }, [collections, documents]);

  // Sort server-filtered documents
  const filtered = useMemo(() => {
    return [...documents].sort((a, b) => {
      let comparison = 0;

      if (sortKey === "createdAt") {
        comparison =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortKey === "sizeBytes") {
        comparison = a.sizeBytes - b.sizeBytes;
      } else if (sortKey === "originalFileName") {
        comparison = (a.title || a.originalFileName).localeCompare(
          b.title || b.originalFileName,
        );
      } else {
        comparison = a.status.localeCompare(b.status);
      }

      return sortAsc ? comparison : -comparison;
    });
  }, [documents, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((previous) => !previous);
    } else {
      setSortKey(key);
      setSortAsc(key !== "createdAt");
    }
  }

  function clearFilters() {
    setSearch("");
    setExternalRefFilter("");
    setCollectionFilter("");
    setStatusFilter("");
  }

  // Download only accepted and authorized documents
  async function handleDownload(doc: DocumentRecord) {
    if (!doc.downloadable || doc.status !== "ACCEPTED") {
      setActionError("This document is not available for download.");
      return;
    }

    setActionError(null);

    try {
      await downloadDocumentFile(doc.id, doc.originalFileName);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Document download failed.",
      );
    }
  }

  // Retry malware scanning
  async function handleRescan(doc: DocumentRecord) {
    if (rescanningId) return;

    setRescanningId(doc.id);
    setActionError(null);

    try {
      await rescanDocument(doc.id);

      // Reload using the backend's normal access rules.
      await loadDocuments();
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Document rescan failed.",
      );
    } finally {
      setRescanningId(null);
    }
  }

  // Theme styles
  const cardClass = `rounded-xl border ${
    isDark
      ? "border-slate-800 bg-slate-900 text-slate-100"
      : "border-slate-200 bg-white text-slate-900"
  }`;

  const mutedClass = isDark ? "text-slate-400" : "text-slate-500";

  const borderClass = isDark ? "border-slate-800" : "border-slate-200";

  const inputClass = `h-10 rounded-lg border px-3 text-sm outline-none focus:ring-2 focus:ring-slate-400 ${
    isDark
      ? "border-slate-700 bg-slate-950 text-slate-100"
      : "border-slate-300 bg-white text-slate-900"
  }`;

  const secondaryBtn = `inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    isDark
      ? "border-slate-700 text-slate-200 hover:bg-slate-800"
      : "border-slate-300 text-slate-700 hover:bg-slate-100"
  }`;

  const primaryBtn = `inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
    isDark
      ? "bg-slate-100 text-slate-900 hover:bg-white"
      : "bg-slate-900 text-white hover:bg-slate-700"
  }`;

  const statusStyles = isDark ? STATUS_BADGE_DARK : STATUS_BADGE_LIGHT;

  const hasFilters = Boolean(
    search.trim() || externalRefFilter.trim() || collectionFilter || statusFilter,
  );

  return (
    <AppShell
      eyebrow="Quarantine Intake & Vault"
      title="Documents"
      description="Submit documents to authorized collections, monitor security scanning, and download accepted files."
    >
      <div className="space-y-6">
        {/* Upload form */}
        <UploadForm
          onUploaded={() => {
            void loadDocuments();
          }}
        />

        {/* Action errors */}
        {actionError && (
          <div
            role="alert"
            className={`rounded-lg border px-4 py-3 text-sm ${
              isDark
                ? "border-red-500/30 bg-red-500/10 text-red-300"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {actionError}
          </div>
        )}

        {/* Document library */}
        <section className={`${cardClass} overflow-hidden`}>
          {/* Section heading */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b p-5 ${borderClass}`}
          >
            <div>
              <h2 className="text-lg font-semibold">Document library</h2>

              <p className={`mt-1 text-sm ${mutedClass}`}>
                View and manage documents available to your account.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadDocuments()}
              disabled={loading}
              className={secondaryBtn}
            >
              <ArrowsClockwise
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          {/* Search and filter controls */}
          <div className={`space-y-3 border-b p-4 sm:p-5 ${borderClass}`}>
            <div className="flex flex-col gap-3 lg:flex-row">
              {/* Search */}
              <div className="relative min-w-0 flex-1">
                <MagnifyingGlass
                  size={17}
                  className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${mutedClass}`}
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search documents"
                  placeholder="Search title, text, or record number"
                  className={`${inputClass} w-full pl-10`}
                />
              </div>

              {/* Deal / Invoice / PO reference filter */}
              <input
                type="search"
                value={externalRefFilter}
                onChange={(event) => setExternalRefFilter(event.target.value)}
                aria-label="Filter by deal, invoice, or PO reference"
                placeholder="Deal, invoice, or PO #"
                className={`${inputClass} w-full lg:w-48`}
              />

              {/* Collection filter */}
              <select
                value={collectionFilter}
                onChange={(event) => setCollectionFilter(event.target.value)}
                aria-label="Filter by collection"
                className={`${inputClass} w-full lg:w-auto`}
              >
                <option value="">All collections</option>

                {collectionOptions.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>

              {/* Status filter */}
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as DocumentStatus | "")
                }
                aria-label="Filter by status"
                className={`${inputClass} w-full lg:w-auto`}
              >
                <option value="">All statuses</option>

                <option value="ACCEPTED">Accepted</option>

                <option value="PENDING_SCAN">Pending scan</option>

                <option value="REJECTED">Rejected</option>

                <option value="RECEIVED">Received</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={secondaryBtn}
                >
                  Clear filters
                </button>
              )}
            </div>

            {!loading && !error && (
              <p className={`text-xs ${mutedClass}`}>
                Showing {filtered.length} document{filtered.length === 1 ? "" : "s"}
              </p>
            )}
          </div>

          {/* Loading state */}
          {loading ? (
            <div
              role="status"
              className={`flex items-center gap-3 p-8 text-sm ${mutedClass}`}
            >
              <ArrowsClockwise size={18} className="animate-spin" />
              Loading documents...
            </div>
          ) : error ? (
            /* Error state */
            <div className="space-y-3 p-6">
              <p
                role="alert"
                className={`text-sm ${
                  isDark ? "text-red-300" : "text-red-700"
                }`}
              >
                {error}
              </p>

              <button
                type="button"
                onClick={() => void loadDocuments()}
                className={secondaryBtn}
              >
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <FileText size={32} className={mutedClass} />

              <p className="mt-3 text-sm font-semibold">
                No matching documents
              </p>

              <p className={`mt-1 text-sm ${mutedClass}`}>
                {hasFilters
                  ? "Try changing your search or clearing the active filters."
                  : "Documents available to your account will appear here."}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`mt-4 ${secondaryBtn}`}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            /* Documents table */
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead>
                  <tr
                    className={`border-b text-xs font-semibold ${
                      isDark
                        ? "border-slate-800 bg-slate-950 text-slate-400"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                    }`}
                  >
                    <th scope="col" className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("originalFileName")}
                        className="inline-flex items-center gap-1"
                      >
                        Document
                        <ArrowsDownUp size={13} />
                      </button>
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      Collection
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      Reference
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      External reference
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      Owner
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("sizeBytes")}
                        className="inline-flex items-center gap-1"
                      >
                        Size
                        <ArrowsDownUp size={13} />
                      </button>
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("createdAt")}
                        className="inline-flex items-center gap-1"
                      >
                        Submitted
                        <ArrowsDownUp size={13} />
                      </button>
                    </th>

                    <th scope="col" className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1"
                      >
                        Status
                        <ArrowsDownUp size={13} />
                      </button>
                    </th>

                    <th scope="col" className="px-5 py-3.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody
                  className={`divide-y ${
                    isDark ? "divide-slate-800" : "divide-slate-200"
                  }`}
                >
                  {filtered.map((doc) => (
                    <tr
                      key={doc.id}
                      className={`transition-colors ${
                        isDark ? "hover:bg-slate-800/50" : "hover:bg-slate-50"
                      }`}
                    >
                      {/* Document title and type */}
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                              isDark
                                ? "border-slate-700 bg-slate-950"
                                : "border-slate-200 bg-slate-50"
                            }`}
                          >
                            <FileText size={19} className={mutedClass} />
                          </div>

                          <div className="min-w-0 max-w-[230px]">
                            <Link
                              to={`/documents/${doc.id}`}
                              className="block truncate font-semibold hover:underline"
                              title={doc.title || doc.originalFileName}
                            >
                              {doc.title || doc.originalFileName}
                            </Link>

                            <p
                              className={`mt-1 truncate text-xs ${mutedClass}`}
                              title={doc.originalFileName}
                            >
                              {doc.originalFileName}
                            </p>

                            <p className={`mt-1 text-xs ${mutedClass}`}>
                              {doc.documentType
                                ? doc.documentType.replaceAll("_", " ")
                                : "Unspecified type"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Collection */}
                      <td className="px-4 py-4">
                        <p className="text-xs font-medium">
                          {doc.collectionName || "Not assigned"}
                        </p>

                        <p className={`mt-1 text-[11px] ${mutedClass}`}>
                          {doc.collectionCode || "-"}
                        </p>
                      </td>

                      {/* Internal reference */}
                      <td
                        className={`px-4 py-4 font-mono text-xs ${mutedClass}`}
                      >
                        {doc.referenceCode}
                      </td>

                      {/* External reference and attached link count */}
                      <td className="px-4 py-4 text-xs">
                        <span
                          className="block max-w-[180px] truncate font-mono"
                          title={doc.externalReference || ""}
                        >
                          {doc.externalReference || "-"}
                        </span>
                        {doc.linkCount > 0 && (
                          <span
                            className={`mt-1 inline-block text-[11px] tabular-nums ${mutedClass}`}
                          >
                            {doc.linkCount} linked record
                            {doc.linkCount === 1 ? "" : "s"}
                          </span>
                        )}
                      </td>

                      {/* Owner */}
                      <td className="px-4 py-4 text-xs">
                        {doc.ownerName || doc.apiClientName || "-"}
                      </td>

                      {/* File size */}
                      <td
                        className={`whitespace-nowrap px-4 py-4 text-xs tabular-nums ${mutedClass}`}
                      >
                        {formatBytes(doc.sizeBytes)}
                      </td>

                      {/* Submission date */}
                      <td
                        className={`whitespace-nowrap px-4 py-4 text-xs ${mutedClass}`}
                      >
                        {formatDateTime(doc.createdAt)}
                      </td>

                      {/* Processing status */}
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium ${statusStyles[doc.status]}`}
                        >
                          {doc.status.replaceAll("_", " ")}
                        </span>

                        <p className={`mt-1 text-[11px] ${mutedClass}`}>
                          {doc.storageZone === "CLEAN_VAULT"
                            ? "Clean vault"
                            : doc.storageZone === "PURGED"
                              ? "File purged"
                              : "Quarantine"}
                        </p>
                      </td>

                      {/* Document actions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {/* Admin or collection MANAGE holder rescan */}
                          {(isAdmin ||
                            (doc.collectionCode &&
                              managedCollectionCodes.has(
                                doc.collectionCode,
                              ))) &&
                            doc.status === "PENDING_SCAN" && (
                            <button
                              type="button"
                              disabled={rescanningId !== null}
                              onClick={() => void handleRescan(doc)}
                              className={secondaryBtn}
                            >
                              <ArrowsClockwise
                                size={14}
                                className={
                                  rescanningId === doc.id ? "animate-spin" : ""
                                }
                              />

                              {rescanningId === doc.id
                                ? "Scanning..."
                                : "Rescan"}
                            </button>
                          )}

                          {/* Details */}
                          <Link
                            to={`/documents/${doc.id}`}
                            className={secondaryBtn}
                          >
                            <Eye size={14} />
                            Details
                          </Link>

                          {/* Download */}
                          <button
                            type="button"
                            disabled={
                              !doc.downloadable || doc.status !== "ACCEPTED"
                            }
                            onClick={() => void handleDownload(doc)}
                            title={
                              doc.downloadable && doc.status === "ACCEPTED"
                                ? "Download verified file"
                                : "Download is blocked until the document is accepted"
                            }
                            className={primaryBtn}
                          >
                            <DownloadSimple size={14} />
                            Download
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
