import { useEffect, useRef, useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle,
  CloudArrowUp,
  FileText,
  ShieldCheck,
  Trash,
  WarningCircle,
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

interface UploadFormProps {
  onUploaded?: (doc: DocumentRecord) => void;
  onClose?: () => void;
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

export function UploadForm({ onUploaded, onClose }: UploadFormProps) {
  const { isDark } = useTheme();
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
        if (allowed.length === 1) {
          setCollectionCode(allowed[0].code);
        }
        setCollectionError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setCollectionError(
          err instanceof ApiError ? err.message : "Unable to load collections.",
        );
      })
      .finally(() => {
        if (active) setLoadingCollections(false);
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
      if (inputRef.current) inputRef.current.value = "";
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
        "Unsupported file format. Allowed: PDF, DOCX, TXT, PNG, JPG, JPEG.",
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
        `File size (${formatBytes(file.size)}) exceeds the 10 MB limit.`,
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
      setSubmitError("Select an authorized collection.");
      return;
    }

    if (!selectedFile) {
      setSubmitError("Select a file to upload.");
      return;
    }

    if (requiresExternalReference && !externalReference.trim()) {
      setSubmitError("Enter an external reference (deal, invoice, or PO number).");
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
      if (inputRef.current) inputRef.current.value = "";

      onUploaded?.(doc);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 413) {
          setSubmitError("The file exceeds the 10 MB upload limit.");
        } else {
          setSubmitError(err.message || "Unable to submit document.");
        }
      } else {
        setSubmitError("Unable to upload the document. Please try again.");
      }
    } finally {
      setUploading(false);
    }
  }

  const labelClass = isDark ? "text-xs font-semibold text-[#f4f4f5]" : "text-xs font-semibold text-[#222222]";
  const mutedText = isDark ? "text-[#a1a1aa]" : "text-[#6a6a6a]";
  const primaryText = isDark ? "text-white" : "text-[#222222]";
  const fieldClass = isDark
    ? "mt-1.5 h-10 w-full rounded-lg border border-[#333333] bg-[#0e0e0e] px-3 text-sm text-white placeholder:text-[#71717a] outline-none transition-colors focus:border-[#a1a1aa] disabled:opacity-60"
    : "mt-1.5 h-10 w-full rounded-lg border border-[#d4d4d4] bg-white px-3 text-sm text-[#222222] placeholder:text-[#8c8c8c] outline-none transition-colors focus:border-[#111827] disabled:bg-[#faf9f7] disabled:opacity-60";

  if (loadingCollections) {
    return (
      <p role="status" className={`py-6 text-sm ${mutedText}`}>
        Loading authorized collections...
      </p>
    );
  }

  if (collectionError) {
    return (
      <div
        role="alert"
        className={`rounded-xl border p-4 text-sm ${
          isDark
            ? "border-red-500/40 bg-red-500/15 text-red-300"
            : "border-red-200 bg-red-50 text-red-700"
        }`}
      >
        {collectionError}
      </div>
    );
  }

  if (collections.length === 0) {
    return (
      <div
        className={`rounded-xl border p-5 text-sm ${
          isDark ? "border-[#2a2a2a] bg-[#0e0e0e]" : "border-[#ebebeb] bg-[#faf9f7]"
        }`}
      >
        <p className={`font-semibold ${primaryText}`}>No submission access</p>
        <p className={`mt-1 ${mutedText}`}>
          Your account currently has read-only access. Contact a collection manager to request upload permission.
        </p>
      </div>
    );
  }

  if (resultDoc) {
    const isAccepted = resultDoc.status === "ACCEPTED";
    const isRejected = resultDoc.status === "REJECTED";
    return (
      <div className="space-y-5" aria-live="polite">
        <div
          className={`rounded-xl border p-5 ${
            isAccepted
              ? isDark
                ? "border-emerald-500/35 bg-emerald-500/15"
                : "border-emerald-200 bg-emerald-50/70"
              : isRejected
                ? isDark
                  ? "border-red-500/35 bg-red-500/15"
                  : "border-red-200 bg-red-50/70"
                : isDark
                  ? "border-amber-500/35 bg-amber-500/15"
                  : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex items-start gap-3">
            {isAccepted ? (
              <CheckCircle
                size={22}
                weight="fill"
                className={`mt-0.5 shrink-0 ${isDark ? "text-emerald-400" : "text-emerald-700"}`}
                aria-hidden="true"
              />
            ) : (
              <WarningCircle
                size={22}
                weight="fill"
                className={`mt-0.5 shrink-0 ${
                  isRejected
                    ? isDark
                      ? "text-red-400"
                      : "text-red-700"
                    : isDark
                      ? "text-amber-400"
                      : "text-amber-700"
                }`}
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${primaryText}`}>
                {isAccepted
                  ? "Document verified and stored"
                  : isRejected
                    ? "Malware detected and file blocked"
                    : "Held in quarantine pending scan"}
              </p>
              <p className={`mt-1 text-xs leading-relaxed ${isDark ? "text-[#d4d4d8]" : "text-[#484848]"}`}>
                {resultDoc.title || resultDoc.originalFileName} ({resultDoc.referenceCode})
              </p>
            </div>
          </div>
        </div>

        <dl
          className={`divide-y rounded-xl border px-4 text-xs ${
            isDark
              ? "divide-[#262626] border-[#262626] bg-[#0e0e0e]"
              : "divide-[#ebebeb] border-[#ebebeb] bg-white"
          }`}
        >
          <div className="flex justify-between gap-4 py-3">
            <dt className={mutedText}>Collection</dt>
            <dd className={`font-medium ${primaryText}`}>{resultDoc.collectionName}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className={mutedText}>Status</dt>
            <dd className={`font-medium ${primaryText}`}>{resultDoc.status.replaceAll("_", " ")}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className={mutedText}>Search text</dt>
            <dd className={`font-medium ${primaryText}`}>
              {resultDoc.extractionMethod === "TIKA"
                ? "Indexed (digital text)"
                : resultDoc.extractionMethod === "TESSERACT_OCR"
                  ? "Indexed (OCR)"
                  : isRejected
                    ? "Skipped"
                    : "Pending retry"}
            </dd>
          </div>
          {resultDoc.externalReference && (
            <div className="flex justify-between gap-4 py-3">
              <dt className={mutedText}>External reference</dt>
              <dd className={`font-mono ${primaryText}`}>{resultDoc.externalReference}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/documents/${resultDoc.id}`}
            onClick={onClose}
            className="sdss-btn-3d h-10 flex-1 px-4 text-xs no-underline"
          >
            <span>Open details</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setResultDoc(null)}
            className="sdss-btn-3d-secondary h-10 px-4 text-xs"
          >
            Submit another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <fieldset disabled={uploading} className="space-y-4 disabled:opacity-80">
        <div>
          <span className={labelClass}>File *</span>
          <div
            onDragOver={(event) => {
              event.preventDefault();
              if (!uploading) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && inputRef.current?.click()}
            className={`mt-1.5 cursor-pointer rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
              dragging
                ? isDark
                  ? "border-white bg-[#1f1f1f]"
                  : "border-[#111827] bg-[#f4f3f0]"
                : isDark
                  ? "border-[#333333] bg-[#0e0e0e] hover:border-[#666666]"
                  : "border-[#d4d4d4] bg-[#faf9f7] hover:border-[#8c8c8c]"
            }`}
          >
            <CloudArrowUp size={26} className={`mx-auto ${mutedText}`} aria-hidden="true" />
            <p className={`mt-2 text-sm font-medium ${primaryText}`}>
              Drop a file here or click to browse
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              PDF, DOCX, TXT, PNG, JPG up to 10 MB
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
              onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
              className="hidden"
            />
          </div>

          {selectedFile && (
            <div
              className={`mt-2.5 flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
                isDark ? "border-[#2a2a2a] bg-[#0e0e0e]" : "border-[#ebebeb] bg-white"
              }`}
            >
              <FileText size={20} className={`shrink-0 ${mutedText}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className={`truncate text-xs font-semibold ${primaryText}`}>
                  {selectedFile.name}
                </p>
                <p className={`text-[11px] tabular-nums ${mutedText}`}>
                  {formatBytes(selectedFile.size)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Remove selected file"
                onClick={() => selectFile(null)}
                className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                  isDark
                    ? "text-[#a1a1aa] hover:bg-red-500/15 hover:text-red-400"
                    : "text-[#6a6a6a] hover:bg-red-50 hover:text-red-700"
                }`}
              >
                <Trash size={15} />
              </button>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="upload-collection" className={labelClass}>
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
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="upload-title" className={labelClass}>
              Title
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
            <label htmlFor="upload-type" className={labelClass}>
              Document type
            </label>
            <select
              id="upload-type"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value)}
              className={fieldClass}
            >
              <option value="">Optional</option>
              {DOCUMENT_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="upload-reference" className={labelClass}>
            External reference{requiresExternalReference ? " *" : " (optional)"}
          </label>
          <input
            id="upload-reference"
            type="text"
            maxLength={120}
            required={requiresExternalReference}
            value={externalReference}
            onChange={(event) => setExternalReference(event.target.value)}
            placeholder="Deal, invoice, or PO number"
            className={fieldClass}
          />
        </div>

        {canSetSubject && (
          <div>
            <label htmlFor="upload-subject" className={labelClass}>
              Employee email (optional)
            </label>
            <input
              id="upload-subject"
              type="email"
              value={subjectUserEmail}
              onChange={(event) => setSubjectUserEmail(event.target.value)}
              placeholder="employee@company.com"
              className={fieldClass}
            />
          </div>
        )}
      </fieldset>

      {validationError && (
        <p role="alert" className={`text-xs font-medium ${isDark ? "text-red-400" : "text-red-700"}`}>
          {validationError}
        </p>
      )}

      {submitError && (
        <div
          role="alert"
          className={`rounded-lg border px-3 py-2.5 text-xs ${
            isDark
              ? "border-red-500/35 bg-red-500/15 text-red-300"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {submitError}
        </div>
      )}

      <div
        className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
          isDark
            ? "border-[#2a2a2a] bg-[#0e0e0e] text-[#a1a1aa]"
            : "border-[#ebebeb] bg-[#faf9f7] text-[#595959]"
        }`}
      >
        <ShieldCheck size={16} className={`mt-0.5 shrink-0 ${primaryText}`} aria-hidden="true" />
        <p>Every upload is screened for malware before it becomes downloadable.</p>
      </div>

      {uploading && (
        <div role="status" className="space-y-1.5">
          <div className={`flex justify-between text-xs ${isDark ? "text-[#d4d4d8]" : "text-[#484848]"}`}>
            <span>{progress === 100 ? "Scanning and indexing text..." : "Uploading file..."}</span>
            <span className="tabular-nums">{progress}%</span>
          </div>
          <div className={`h-1.5 w-full overflow-hidden rounded-full ${isDark ? "bg-[#2a2a2a]" : "bg-[#ebebeb]"}`}>
            <div
              className={`h-full transition-all duration-200 ${isDark ? "bg-white" : "bg-[#111827]"}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="sdss-btn-3d-secondary h-10 px-4 text-xs"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={uploading || !selectedFile || !selectedCollection}
          className="sdss-btn-3d h-10 flex-1 px-4 text-xs sm:flex-none"
        >
          <ShieldCheck size={15} aria-hidden="true" />
          {uploading ? "Processing..." : "Submit document"}
        </button>
      </div>
    </form>
  );
}
