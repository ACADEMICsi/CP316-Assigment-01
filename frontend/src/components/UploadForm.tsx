import { useEffect, useRef, useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  CloudArrowUp,
  FileText,
  ShieldCheck,
  Trash,
} from "@phosphor-icons/react";

import { ApiError } from "../api/client";
import { listCollections, type CollectionSummary } from "../api/access";

import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  formatBytes,
  uploadDocument,
  type DocumentRecord,
} from "../api/documents";

import { useTheme } from "../theme/ThemeContext";

import {
  DocumentProcessingTimeline,
  buildDocumentTimeline,
} from "./DocumentProcessingTimeline";

interface UploadFormProps {
  onUploaded?: (doc: DocumentRecord) => void;
}

const DOCUMENT_TYPES = [
  { value: "CONTRACT", label: "Contract" },
  { value: "INVOICE", label: "Invoice" },
  { value: "PURCHASE_ORDER", label: "Purchase Order" },
  { value: "TENDER", label: "Tender" },
  { value: "HR_LETTER", label: "HR Letter" },
  { value: "SITE_DOCUMENT", label: "Site Document" },
  { value: "OTHER", label: "Other" },
];

export function UploadForm({ onUploaded }: UploadFormProps) {
  const { theme, isDark } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);

  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [loadingCollections, setLoadingCollections] = useState(true);
  const [collectionError, setCollectionError] = useState<string | null>(null);

  const [collectionCode, setCollectionCode] = useState("");
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [externalReference, setExternalReference] = useState("");
  const [subjectUserEmail, setSubjectUserEmail] = useState("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultDoc, setResultDoc] = useState<DocumentRecord | null>(null);

  // Load collections that the current user can submit to.
  useEffect(() => {
    let active = true;

    listCollections()
      .then((rows) => {
        if (!active) return;

        const allowed = rows.filter(
          (collection) =>
            collection.callerPermissions.includes("SUBMIT") ||
            collection.callerPermissions.includes("MANAGE"),
        );

        setCollections(allowed);
        setCollectionError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;

        setCollectionError(
          err instanceof ApiError ? err.message : "Unable to load collections.",
        );
      })
      .finally(() => {
        if (active) {
          setLoadingCollections(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedCollection = collections.find(
    (collection) => collection.code === collectionCode,
  );

  const canSetSubject =
    selectedCollection?.subjectCanView === true &&
    selectedCollection.callerPermissions.includes("MANAGE");

  const requiresExternalReference =
    collectionCode === "CLIENT_CONTRACTS" ||
    collectionCode === "INVOICES_POS" ||
    documentType === "CONTRACT" ||
    documentType === "INVOICE" ||
    documentType === "PURCHASE_ORDER";

  function selectFile(file: File | null) {
    if (uploading) return;

    setSubmitError(null);
    setResultDoc(null);
    setProgress(0);
    setValidationError(null);

    if (!file) {
      setSelectedFile(null);

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      return;
    }

    const parts = file.name.split(".");
    const extension =
      parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";

    if (
      !ALLOWED_EXTENSIONS.includes(
        extension as (typeof ALLOWED_EXTENSIONS)[number],
      )
    ) {
      setSelectedFile(null);
      setValidationError(
        "Unsupported file format. Allowed formats: PDF, DOCX, TXT, PNG, JPG, JPEG.",
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setValidationError("The selected file is empty.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setValidationError(
        `File size (${formatBytes(file.size)}) exceeds the 10 MB maximum limit.`,
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setSelectedFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);

    if (!uploading) {
      selectFile(event.dataTransfer.files?.[0] ?? null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (uploading) return;

    setSubmitError(null);

    if (!selectedCollection) {
      setSubmitError("Please select an authorized collection.");
      return;
    }

    if (!selectedFile) {
      setSubmitError("Please select a document to upload.");
      return;
    }

    if (requiresExternalReference && !externalReference.trim()) {
      setSubmitError("An external reference is required for this document.");
      return;
    }

    setUploading(true);
    setProgress(0);
    setResultDoc(null);

    try {
      const doc = await uploadDocument(
        selectedFile,
        (percent) => setProgress(percent),
        {
          collectionCode,
          title: title.trim() || undefined,
          documentType: documentType || undefined,
          externalReference: externalReference.trim() || undefined,
          subjectUserEmail: canSetSubject
            ? subjectUserEmail.trim() || undefined
            : undefined,
        },
      );

      setResultDoc(doc);
      setSelectedFile(null);
      setTitle("");
      setDocumentType("");
      setExternalReference("");
      setSubjectUserEmail("");

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      onUploaded?.(doc);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        switch (err.status) {
          case 400:
            setSubmitError(err.message || "Invalid document information.");
            break;

          case 403:
            setSubmitError(
              "You do not have permission to submit this document. " +
                err.message,
            );
            break;

          case 413:
            setSubmitError("The file exceeds the 10 MB upload limit.");
            break;

          case 503:
            setSubmitError(err.message);
            break;

          default:
            setSubmitError(err.message);
        }
      } else {
        setSubmitError("Unable to upload the document. Please try again.");
      }
    } finally {
      setUploading(false);
    }
  }

  const cardClass = `rounded-xl border p-5 sm:p-6 ${
    isDark
      ? "border-slate-800 bg-slate-900 text-slate-100"
      : "border-slate-200 bg-white text-slate-900"
  }`;

  const mutedClass = isDark ? "text-slate-400" : "text-slate-500";

  const fieldClass = `mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-60 ${
    isDark
      ? "border-slate-700 bg-slate-950 text-slate-100"
      : "border-slate-300 bg-white text-slate-900"
  }`;

  const buttonClass = `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    isDark
      ? "bg-slate-100 text-slate-900 hover:bg-white"
      : "bg-slate-900 text-white hover:bg-slate-700"
  }`;

  const statusClass: Record<DocumentRecord["status"], string> = {
    ACCEPTED: isDark ? "text-green-400" : "text-green-700",
    REJECTED: isDark ? "text-red-400" : "text-red-700",
    PENDING_SCAN: isDark ? "text-amber-400" : "text-amber-700",
    RECEIVED: mutedClass,
  };

  return (
    <div className="space-y-5">
      <section className={cardClass}>
        <header className="mb-5">
          <h2 className="text-lg font-semibold">Submit document</h2>

          <p className={`mt-1 text-sm ${mutedClass}`}>
            Submit a document for security scanning and secure storage.
          </p>
        </header>

        {loadingCollections ? (
          <p role="status" className={`text-sm ${mutedClass}`}>
            Loading authorized collections...
          </p>
        ) : collectionError ? (
          <div role="alert" className="text-sm text-red-500">
            {collectionError}

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ml-2 underline"
            >
              Retry
            </button>
          </div>
        ) : collections.length === 0 ? (
          <div
            className={`rounded-lg border p-4 text-sm ${
              isDark
                ? "border-slate-700 bg-slate-950"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <p className="font-medium">No submission access</p>

            <p className={`mt-1 ${mutedClass}`}>
              You do not currently have SUBMIT or MANAGE permission for any
              collection. Contact your collection owner to request access.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <fieldset
              disabled={uploading}
              className="space-y-5 disabled:opacity-80"
            >
              <div>
                <label
                  htmlFor="upload-collection"
                  className="text-sm font-medium"
                >
                  Collection *
                </label>

                <select
                  id="upload-collection"
                  required
                  value={collectionCode}
                  onChange={(event) => {
                    setCollectionCode(event.target.value);
                    setSubjectUserEmail("");
                    setSubmitError(null);
                  }}
                  className={fieldClass}
                >
                  <option value="">Select a collection</option>

                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.code}>
                      {collection.name}
                    </option>
                  ))}
                </select>

                {selectedCollection?.description && (
                  <p className={`mt-1.5 text-xs ${mutedClass}`}>
                    {selectedCollection.description}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="upload-title" className="text-sm font-medium">
                    Document title
                  </label>

                  <input
                    id="upload-title"
                    type="text"
                    maxLength={255}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Defaults to file name"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="upload-type" className="text-sm font-medium">
                    Document type
                  </label>

                  <select
                    id="upload-type"
                    value={documentType}
                    onChange={(event) => setDocumentType(event.target.value)}
                    className={fieldClass}
                  >
                    <option value="">Select document type</option>

                    {DOCUMENT_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="upload-reference"
                    className="text-sm font-medium"
                  >
                    External reference
                    {requiresExternalReference ? " *" : " (optional)"}
                  </label>

                  <input
                    id="upload-reference"
                    type="text"
                    maxLength={120}
                    required={requiresExternalReference}
                    value={externalReference}
                    onChange={(event) =>
                      setExternalReference(event.target.value)
                    }
                    placeholder="e.g. DEAL-2026-041 or INV-2026-001"
                    className={fieldClass}
                  />

                  <p className={`mt-1 text-xs ${mutedClass}`}>
                    Deal number, invoice number or purchase order reference.
                  </p>
                </div>

                {canSetSubject && (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="upload-subject"
                      className="text-sm font-medium"
                    >
                      Employee email (optional)
                    </label>

                    <input
                      id="upload-subject"
                      type="email"
                      value={subjectUserEmail}
                      onChange={(event) =>
                        setSubjectUserEmail(event.target.value)
                      }
                      placeholder="employee@company.local"
                      className={fieldClass}
                    />

                    <p className={`mt-1 text-xs ${mutedClass}`}>
                      Identify the employee associated with this document.
                    </p>
                  </div>
                )}
              </div>

              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!uploading) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed px-4 py-8 text-center ${
                  dragging
                    ? "border-slate-500"
                    : isDark
                      ? "border-slate-700 bg-slate-950"
                      : "border-slate-300 bg-slate-50"
                }`}
              >
                <CloudArrowUp
                  size={32}
                  className={`mx-auto ${mutedClass}`}
                  aria-hidden="true"
                />

                <p className="mt-3 text-sm font-medium">
                  Drag and drop a document here
                </p>

                <p className={`mt-1 text-xs ${mutedClass}`}>
                  PDF, DOCX, TXT, PNG, JPG, JPEG
                </p>

                <p className={`mt-1 text-xs ${mutedClass}`}>
                  Maximum file size: 10 MB
                </p>

                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                  onChange={(event) =>
                    selectFile(event.target.files?.[0] ?? null)
                  }
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className={`mt-4 ${buttonClass}`}
                >
                  Browse files
                </button>
              </div>

              {selectedFile && (
                <div
                  className={`flex items-center gap-3 rounded-lg border p-3 ${
                    isDark ? "border-slate-700" : "border-slate-200"
                  }`}
                >
                  <FileText size={24} className={mutedClass} />

                  <div className="min-w-0 flex-1">
                    <p className="break-all text-sm font-medium">
                      {selectedFile.name}
                    </p>

                    <p className={`text-xs ${mutedClass}`}>
                      {formatBytes(selectedFile.size)}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Remove selected file"
                    onClick={() => selectFile(null)}
                    className="rounded-md p-2 text-red-500"
                  >
                    <Trash size={18} />
                  </button>
                </div>
              )}
            </fieldset>

            {validationError && (
              <p role="alert" className="text-sm text-red-500">
                {validationError}
              </p>
            )}

            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-500"
              >
                {submitError}
              </div>
            )}

            <div
              className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${mutedClass} ${
                isDark
                  ? "border-slate-700 bg-slate-950"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <ShieldCheck size={20} className="shrink-0" />

              <p>
                Documents remain in quarantine until they pass malware scanning.
                Infected files are rejected.
              </p>
            </div>

            {uploading && (
              <div role="status">
                <div className="mb-2 flex justify-between text-xs">
                  <span>
                    {progress === 100
                      ? "Processing and scanning..."
                      : "Uploading document..."}
                  </span>

                  <span>{progress}%</span>
                </div>

                <progress
                  value={progress}
                  max={100}
                  aria-label="File upload progress"
                  className="h-2 w-full accent-slate-500"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={uploading || !selectedFile || !selectedCollection}
                className={`${buttonClass} w-full sm:w-auto`}
              >
                <ShieldCheck size={18} />

                {uploading
                  ? "Processing document..."
                  : "Submit for security scan"}
              </button>
            </div>
          </form>
        )}
      </section>

      {resultDoc && (
        <section className={cardClass} aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">Submission result</h3>

              <p
                className={`mt-1 text-sm font-medium ${statusClass[resultDoc.status]}`}
              >
                {resultDoc.status.replaceAll("_", " ")}
              </p>
            </div>

            <Link
              to={`/documents/${resultDoc.id}`}
              className="text-sm font-medium underline"
            >
              Inspect details
            </Link>
          </div>

          <dl className="my-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className={mutedClass}>Document</dt>
              <dd className="break-all font-medium">
                {resultDoc.title || resultDoc.originalFileName}
              </dd>
            </div>

            <div>
              <dt className={mutedClass}>Collection</dt>
              <dd>{resultDoc.collectionName}</dd>
            </div>

            <div>
              <dt className={mutedClass}>Reference code</dt>
              <dd>{resultDoc.referenceCode}</dd>
            </div>

            <div>
              <dt className={mutedClass}>External reference</dt>
              <dd>{resultDoc.externalReference || "Not provided"}</dd>
            </div>

            <div className="sm:col-span-2">
              <dt className={mutedClass}>SHA-256 checksum</dt>
              <dd className="mt-1 break-all font-mono text-xs">
                {resultDoc.checksum || "Not available"}
              </dd>
            </div>
          </dl>

          <DocumentProcessingTimeline
            stages={buildDocumentTimeline(resultDoc)}
            theme={theme}
          />
        </section>
      )}
    </div>
  );
}
