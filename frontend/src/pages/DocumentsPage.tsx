import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowsClockwise,
  ArrowsDownUp,
  CloudArrowUp,
  DownloadSimple,
  Eye,
  FileText,
  MagnifyingGlass,
  X,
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

const STATUS_BADGE_LIGHT: Record<DocumentStatus, string> = {
  ACCEPTED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  PENDING_SCAN: "border-amber-200 bg-amber-50 text-amber-800",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
  RECEIVED: "border-[#e5e7eb] bg-[#faf9f7] text-[#484848]",
};

const STATUS_BADGE_DARK: Record<DocumentStatus, string> = {
  ACCEPTED: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  PENDING_SCAN: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  REJECTED: "border-red-500/35 bg-red-500/15 text-red-300",
  RECEIVED: "border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]",
};

const STATUS_LABEL: Record<DocumentStatus, string> = {
  ACCEPTED: "Accepted",
  PENDING_SCAN: "Pending scan",
  REJECTED: "Rejected",
  RECEIVED: "Received",
};

type SortKey = "createdAt" | "originalFileName" | "status";

export function DocumentsPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const isAdmin = user?.role === "ADMIN";

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rescanningId, setRescanningId] = useState<string | null>(null);
  const [uploadDrawerOpen, setUploadDrawerOpen] = useState(
    () => searchParams.get("upload") === "1",
  );

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(() => (searchParams.get("q") ?? "").trim());
  const [externalRefFilter, setExternalRefFilter] = useState("");
  const [debouncedExternalRef, setDebouncedExternalRef] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | "">("");

  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    if (searchParams.get("upload") === "1") {
      setUploadDrawerOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!uploadDrawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeUploadDrawer();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [uploadDrawerOpen]);

  function openUploadDrawer() {
    setUploadDrawerOpen(true);
  }

  function closeUploadDrawer() {
    setUploadDrawerOpen(false);
    if (searchParams.get("upload") === "1") {
      const next = new URLSearchParams(searchParams);
      next.delete("upload");
      setSearchParams(next, { replace: true });
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setDebouncedExternalRef(externalRefFilter.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, externalRefFilter]);

  useEffect(() => {
    let active = true;
    listCollections()
      .then((rows) => {
        if (active) setCollections(rows);
      })
      .catch(() => {
        // Fallback to collections present in returned documents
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

  const canSubmitAny = useMemo(
    () =>
      collections.some(
        (col) =>
          col.callerPermissions.includes("SUBMIT") ||
          col.callerPermissions.includes("MANAGE"),
      ),
    [collections],
  );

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

  const filtered = useMemo(() => {
    return [...documents].sort((a, b) => {
      let comparison = 0;
      if (sortKey === "createdAt") {
        comparison =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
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

  async function handleRescan(doc: DocumentRecord) {
    if (rescanningId) return;
    setRescanningId(doc.id);
    setActionError(null);
    try {
      await rescanDocument(doc.id);
      await loadDocuments();
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : "Document rescan failed.",
      );
    } finally {
      setRescanningId(null);
    }
  }

  const surface = isDark
    ? "border-[#262626] bg-[#141414] text-[#fafafa]"
    : "border-[#ebebeb] bg-white text-[#222222]";
  const primaryText = isDark ? "text-white" : "text-[#222222]";
  const mutedText = isDark ? "text-[#a1a1aa]" : "text-[#6a6a6a]";
  const divider = isDark ? "border-[#262626]" : "border-[#ebebeb]";
  const divideY = isDark ? "divide-[#262626]" : "divide-[#ebebeb]";
  const statusStyles = isDark ? STATUS_BADGE_DARK : STATUS_BADGE_LIGHT;

  const inputClass = isDark
    ? "h-10 rounded-lg border border-[#333333] bg-[#0e0e0e] px-3 text-sm text-white placeholder:text-[#71717a] outline-none transition-colors focus:border-[#a1a1aa]"
    : "h-10 rounded-lg border border-[#d4d4d4] bg-white px-3 text-sm text-[#222222] placeholder:text-[#8c8c8c] outline-none transition-colors focus:border-[#111827]";

  const subtleBtn = isDark
    ? "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#333333] bg-[#1c1c1c] px-2.5 text-xs font-medium text-[#f4f4f5] transition-colors hover:border-[#52525b] hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
    : "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#dddddd] bg-white px-2.5 text-xs font-medium text-[#222222] transition-colors hover:border-[#222222] hover:bg-[#faf9f7] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer";

  const solidBtn = isDark
    ? "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-medium text-[#0a0a0a] transition-colors hover:bg-[#e4e4e7] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
    : "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer";

  const hasFilters = Boolean(
    search.trim() || externalRefFilter.trim() || collectionFilter || statusFilter,
  );

  return (
    <AppShell
      title="Documents"
      description="Search inside company files, inspect details, download verified documents, or submit new uploads."
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDocuments()}
            disabled={loading}
            title="Refresh list"
            className="sdss-btn-3d-secondary h-10 px-3 text-xs"
          >
            <ArrowsClockwise
              size={15}
              className={loading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={openUploadDrawer}
            className="sdss-btn-3d h-10 px-4 text-xs"
          >
            <CloudArrowUp size={16} aria-hidden="true" />
            Submit document
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Search & Filter Bar Right at the Top */}
        <section className={`rounded-xl border p-4 ${surface}`}>
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <MagnifyingGlass
                size={16}
                className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search documents"
                placeholder="Search by title, extracted text, file name, or PO number"
                className={`${inputClass} w-full pl-9`}
              />
            </div>

            <input
              type="search"
              value={externalRefFilter}
              onChange={(event) => setExternalRefFilter(event.target.value)}
              aria-label="Filter by external reference"
              placeholder="Ref / PO #"
              className={`${inputClass} w-full lg:w-36`}
            />

            <select
              value={collectionFilter}
              onChange={(event) => setCollectionFilter(event.target.value)}
              aria-label="Filter by collection"
              className={`${inputClass} w-full lg:w-44`}
            >
              <option value="">All collections</option>
              {collectionOptions.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as DocumentStatus | "")
              }
              aria-label="Filter by status"
              className={`${inputClass} w-full lg:w-36`}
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
                className="sdss-btn-3d-secondary h-10 shrink-0 px-3 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {!loading && !error && (
            <p className={`mt-2.5 text-xs tabular-nums ${mutedText}`}>
              {filtered.length} document{filtered.length === 1 ? "" : "s"} found
            </p>
          )}
        </section>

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

        {/* Document Library Table */}
        <section className={`overflow-hidden rounded-xl border ${surface}`}>
          {loading ? (
            <div
              role="status"
              className={`flex items-center gap-3 px-6 py-10 text-sm ${mutedText}`}
            >
              <ArrowsClockwise size={17} className="animate-spin" aria-hidden="true" />
              Loading documents...
            </div>
          ) : error ? (
            <div className="space-y-3 p-6">
              <p role="alert" className={`text-sm ${isDark ? "text-red-400" : "text-red-700"}`}>
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadDocuments()}
                className={subtleBtn}
              >
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <FileText size={30} className={mutedText} aria-hidden="true" />
              <p className={`mt-3 text-sm font-semibold ${primaryText}`}>
                No matching documents
              </p>
              <p className={`mt-1 max-w-sm text-sm ${mutedText}`}>
                {hasFilters
                  ? "Try a different keyword or clear the active filters."
                  : "Submit your first document to scan, index, and store it in your library."}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="sdss-btn-3d-secondary h-9 px-4 text-xs"
                  >
                    Clear filters
                  </button>
                ) : (
                  canSubmitAny && (
                    <button
                      type="button"
                      onClick={openUploadDrawer}
                      className="sdss-btn-3d h-9 px-4 text-xs"
                    >
                      <CloudArrowUp size={15} aria-hidden="true" />
                      Submit document
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <table className="w-full table-fixed text-left text-sm">
                  <thead>
                    <tr
                      className={`border-b text-xs font-medium ${
                        isDark
                          ? "border-[#262626] bg-[#1a1a1a] text-[#a1a1aa]"
                          : "border-[#ebebeb] bg-[#faf9f7] text-[#595959]"
                      }`}
                    >
                      <th scope="col" className="w-[34%] px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("originalFileName")}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? "hover:text-white" : "hover:text-[#222222]"
                          }`}
                        >
                          Document
                          <ArrowsDownUp size={12} aria-hidden="true" />
                        </button>
                      </th>
                      <th scope="col" className="w-[20%] px-3 py-3">
                        Collection
                      </th>
                      <th scope="col" className="w-[16%] px-3 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("createdAt")}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? "hover:text-white" : "hover:text-[#222222]"
                          }`}
                        >
                          Submitted
                          <ArrowsDownUp size={12} aria-hidden="true" />
                        </button>
                      </th>
                      <th scope="col" className="w-[12%] px-3 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("status")}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            isDark ? "hover:text-white" : "hover:text-[#222222]"
                          }`}
                        >
                          Status
                          <ArrowsDownUp size={12} aria-hidden="true" />
                        </button>
                      </th>
                      <th scope="col" className="w-[18%] px-4 py-3 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className={`divide-y ${divideY}`}>
                    {filtered.map((doc) => {
                      const canRescan =
                        doc.status === "PENDING_SCAN" &&
                        (isAdmin ||
                          (Boolean(doc.collectionCode) &&
                            managedCollectionCodes.has(doc.collectionCode)));

                      return (
                        <tr
                          key={doc.id}
                          className={`transition-colors ${
                            isDark ? "hover:bg-[#1c1c1c]" : "hover:bg-[#faf9f7]"
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <div className="min-w-0">
                              <Link
                                to={`/documents/${doc.id}`}
                                className={`block truncate font-semibold hover:underline ${primaryText}`}
                                title={doc.title || doc.originalFileName}
                              >
                                {doc.title || doc.originalFileName}
                              </Link>
                              <p
                                className={`mt-0.5 truncate text-xs ${mutedText}`}
                                title={`${doc.originalFileName} (${doc.referenceCode})`}
                              >
                                {doc.originalFileName} - {formatBytes(doc.sizeBytes)} -{" "}
                                <span className="font-mono text-[11px]">{doc.referenceCode}</span>
                              </p>
                            </div>
                          </td>

                          <td className="px-3 py-3.5">
                            <p className={`truncate text-xs font-medium ${primaryText}`}>
                              {doc.collectionName || "Not assigned"}
                            </p>
                            {(doc.externalReference || doc.linkCount > 0) && (
                              <p className={`mt-0.5 truncate font-mono text-[11px] ${mutedText}`}>
                                {doc.externalReference || ""}
                                {doc.externalReference && doc.linkCount > 0 ? " / " : ""}
                                {doc.linkCount > 0
                                  ? `${doc.linkCount} link${doc.linkCount === 1 ? "" : "s"}`
                                  : ""}
                              </p>
                            )}
                          </td>

                          <td className="px-3 py-3.5">
                            <p className={`truncate text-xs font-medium ${primaryText}`}>
                              {doc.ownerName || doc.apiClientName || "-"}
                            </p>
                            <p className={`mt-0.5 truncate text-[11px] tabular-nums ${mutedText}`}>
                              {formatDateTime(doc.createdAt)}
                            </p>
                          </td>

                          <td className="px-3 py-3.5">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyles[doc.status]}`}
                            >
                              {STATUS_LABEL[doc.status]}
                            </span>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              {canRescan && (
                                <button
                                  type="button"
                                  disabled={rescanningId !== null}
                                  onClick={() => void handleRescan(doc)}
                                  title="Rescan quarantined file"
                                  className={subtleBtn}
                                >
                                  <ArrowsClockwise
                                    size={13}
                                    className={rescanningId === doc.id ? "animate-spin" : ""}
                                    aria-hidden="true"
                                  />
                                  Rescan
                                </button>
                              )}

                              <Link
                                to={`/documents/${doc.id}`}
                                className={`${subtleBtn} no-underline`}
                              >
                                <Eye size={13} aria-hidden="true" />
                                Details
                              </Link>

                              <button
                                type="button"
                                disabled={!doc.downloadable || doc.status !== "ACCEPTED"}
                                onClick={() => void handleDownload(doc)}
                                title={
                                  doc.downloadable
                                    ? "Download verified file"
                                    : "Available once scan passes"
                                }
                                className={solidBtn}
                              >
                                <DownloadSimple size={13} aria-hidden="true" />
                                <span className="hidden xl:inline">Download</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className={`divide-y md:hidden ${divideY}`}>
                {filtered.map((doc) => (
                  <div key={doc.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/documents/${doc.id}`}
                          className={`block truncate text-sm font-semibold hover:underline ${primaryText}`}
                        >
                          {doc.title || doc.originalFileName}
                        </Link>
                        <p className={`mt-0.5 truncate text-xs ${mutedText}`}>
                          {doc.collectionName} - {formatBytes(doc.sizeBytes)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyles[doc.status]}`}
                      >
                        {STATUS_LABEL[doc.status]}
                      </span>
                    </div>

                    <div className={`flex items-center justify-between gap-2 text-xs ${mutedText}`}>
                      <span className="truncate">{doc.ownerName || doc.apiClientName || "-"}</span>
                      <span className="shrink-0 tabular-nums">{formatDateTime(doc.createdAt)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/documents/${doc.id}`}
                        className={`${subtleBtn} flex-1 no-underline`}
                      >
                        <Eye size={14} aria-hidden="true" />
                        Details
                      </Link>
                      <button
                        type="button"
                        disabled={!doc.downloadable || doc.status !== "ACCEPTED"}
                        onClick={() => void handleDownload(doc)}
                        className={`${solidBtn} flex-1`}
                      >
                        <DownloadSimple size={14} aria-hidden="true" />
                        Download
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Right-to-Left Slide-Over Upload Drawer */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          uploadDrawerOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!uploadDrawerOpen}
      >
        <div
          onClick={closeUploadDrawer}
          className={`absolute inset-0 backdrop-blur-[1px] ${
            isDark ? "bg-black/60" : "bg-black/25"
          }`}
        />

        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Submit document"
          className={`absolute right-0 top-0 flex h-full w-full max-w-[500px] flex-col border-l shadow-2xl transition-transform duration-300 ease-out ${
            isDark ? "border-[#2a2a2a] bg-[#141414]" : "border-[#ebebeb] bg-white"
          } ${uploadDrawerOpen ? "translate-x-0" : "translate-x-full"}`}
        >
          <div className={`flex items-center justify-between border-b px-6 py-4 ${divider}`}>
            <div>
              <h2 className={`text-base font-semibold ${primaryText}`}>Submit document</h2>
              <p className={`mt-0.5 text-xs ${mutedText}`}>
                Upload a file to scan, index, and store in your library.
              </p>
            </div>
            <button
              type="button"
              onClick={closeUploadDrawer}
              aria-label="Close upload panel"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isDark
                  ? "border-[#333333] bg-[#1c1c1c] text-[#a1a1aa] hover:border-[#666666] hover:text-white"
                  : "border-[#ebebeb] text-[#595959] hover:border-[#222222] hover:text-[#222222]"
              }`}
            >
              <X size={17} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            <UploadForm
              onUploaded={() => {
                void loadDocuments();
              }}
              onClose={closeUploadDrawer}
            />
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
