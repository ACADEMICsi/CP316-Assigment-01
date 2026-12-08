import { refreshSession } from "./auth";
import { ApiError, apiRequest, getAccessToken, setAccessToken } from "./client";

export type DocumentStatus =
  | "RECEIVED"
  | "PENDING_SCAN"
  | "ACCEPTED"
  | "REJECTED";

export type ScanStatus =
  | "PENDING"
  | "CLEAN"
  | "INFECTED"
  | "SCANNER_UNAVAILABLE";

export type ExtractionMethod = "TIKA" | "TESSERACT_OCR" | "PENDING" | "FAILED";

export type StorageZone = "QUARANTINE" | "CLEAN_VAULT" | "PURGED";

export interface DocumentRecord {
  id: string;
  referenceCode: string;
  ownerUserId: string;
  ownerName: string;
  ownerDepartment: string | null;

  // Sprint 3: Document metadata
  apiClientId: string | null;
  apiClientName: string | null;
  collectionId: string;
  collectionCode: string;
  collectionName: string;
  title: string | null;
  documentType: string | null;
  externalReference: string | null;
  subjectUserId: string | null;
  checksum: string | null;

  originalFileName: string;
  fileExtension: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  scanStatus: ScanStatus;
  scanDetails: string | null;
  extractionMethod: ExtractionMethod | null;
  extractedText: string | null;
  storageZone: StorageZone;
  downloadable: boolean;
  linkCount: number;
  notificationStatus?: 'SENT' | 'FAILED' | null;
  notificationSentAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentLinkRecord {
  id: string;
  documentId: string;
  systemName: string;
  recordNumber: string;
  note: string | null;
  createdByActor: string;
  createdAt: string;
}

export interface DocumentShareRecord {
  id: string;
  documentId: string;
  recipientUserId: string;
  recipientName: string;
  recipientEmail: string;
  recipientDepartment: string | null;
  sharedByUserId: string;
  sharedByName: string;
  sharedByDepartment: string | null;
  note: string | null;
  expiresAt: string | null;
  active: boolean;
  callerCanRevoke: boolean;
  createdAt: string;
}

export interface LinkSystemOption {
  name: string;
  departmentName: string | null;
  connectedToCollection: boolean;
  registered: boolean;
}

export interface LinkRecordOption {
  recordNumber: string;
  systemName: string | null;
  documentId: string;
  documentTitle: string | null;
  collectionName: string;
  sharedWithMe: boolean;
}

export interface LinkOptionsResponse {
  systems: LinkSystemOption[];
  records: LinkRecordOption[];
}

export interface UpdateDocumentPayload {
  title?: string;
  documentType?: string;
  externalReference?: string;
  collectionCode?: string;
}

// Sprint 3: Upload metadata
export interface UploadDocumentMetadata {
  collectionCode: string;
  title?: string;
  documentType?: string;
  externalReference?: string;
  subjectUserEmail?: string;
}

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "docx",
  "txt",
  "png",
  "jpg",
  "jpeg",
] as const;

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB"];

  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );

  const value = bytes / Math.pow(1024, idx);

  return `${
    value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)
  } ${units[idx]}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

// Sprint 3: Collection and external reference filters
export function listDocuments(params?: {
  q?: string;
  status?: DocumentStatus | "";
  collection?: string;
  externalReference?: string;
}): Promise<DocumentRecord[]> {
  const search = new URLSearchParams();

  if (params?.q?.trim()) {
    search.set("q", params.q.trim());
  }

  if (params?.status) {
    search.set("status", params.status);
  }

  if (params?.collection?.trim()) {
    search.set("collection", params.collection.trim());
  }

  if (params?.externalReference?.trim()) {
    search.set("externalReference", params.externalReference.trim());
  }

  const qs = search.toString();

  return apiRequest<DocumentRecord[]>(`/api/v1/documents${qs ? `?${qs}` : ""}`);
}

export function getDocument(id: string): Promise<DocumentRecord> {
  return apiRequest<DocumentRecord>(`/api/v1/documents/${id}`);
}

export function rescanDocument(id: string): Promise<DocumentRecord> {
  return apiRequest<DocumentRecord>(`/api/v1/documents/${id}/rescan`, {
    method: "POST",
  });
}

export function retryExtractionDocument(id: string): Promise<DocumentRecord> {
  return apiRequest<DocumentRecord>(`/api/v1/documents/${id}/extract`, {
    method: "POST",
  });
}

export function listDocumentLinks(documentId: string): Promise<DocumentLinkRecord[]> {
  return apiRequest<DocumentLinkRecord[]>(`/api/v1/documents/${documentId}/links`);
}

export function createDocumentLink(
  documentId: string,
  payload: { systemName: string; recordNumber: string; note?: string },
): Promise<DocumentLinkRecord> {
  return apiRequest<DocumentLinkRecord>(`/api/v1/documents/${documentId}/links`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteDocumentLink(
  documentId: string,
  linkId: string,
): Promise<void> {
  return apiRequest<void>(`/api/v1/documents/${documentId}/links/${linkId}`, {
    method: "DELETE",
  });
}

export function listDocumentShares(documentId: string): Promise<DocumentShareRecord[]> {
  return apiRequest<DocumentShareRecord[]>(`/api/v1/documents/${documentId}/shares`);
}

export function shareDocument(
  documentId: string,
  payload: { recipientUserId?: string; recipientEmail?: string; note?: string; expiresAt?: string | null },
): Promise<DocumentShareRecord> {
  return apiRequest<DocumentShareRecord>(`/api/v1/documents/${documentId}/shares`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function revokeDocumentShare(
  documentId: string,
  shareId: string,
): Promise<void> {
  return apiRequest<void>(`/api/v1/documents/${documentId}/shares/${shareId}`, {
    method: "DELETE",
  });
}

export function getDocumentLinkOptions(collectionId?: string): Promise<LinkOptionsResponse> {
  const qs = collectionId ? `?collectionId=${encodeURIComponent(collectionId)}` : "";
  return apiRequest<LinkOptionsResponse>(`/api/v1/documents/link-options${qs}`);
}

export function updateDocument(
  documentId: string,
  payload: UpdateDocumentPayload,
): Promise<DocumentRecord> {
  return apiRequest<DocumentRecord>(`/api/v1/documents/${documentId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteDocument(documentId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/documents/${documentId}`, {
    method: "DELETE",
  });
}

function sendUploadXhr(
  file: File,
  token: string | null,
  onProgress?: (percent: number) => void,
  metadata?: UploadDocumentMetadata,
): Promise<DocumentRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("POST", `${API_BASE_URL}/api/v1/documents`, true);

    xhr.withCredentials = true;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(
          100,
          Math.round((event.loaded / event.total) * 100),
        );

        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as DocumentRecord);
        } catch {
          reject(new ApiError("Unexpected response from server", xhr.status));
        }

        return;
      }

      let message = `Upload failed (${xhr.status})`;

      try {
        const parsed = JSON.parse(xhr.responseText) as {
          message?: string;
        };

        if (parsed.message) {
          message = parsed.message;
        }
      } catch {
        // Keep fallback message
      }

      reject(new ApiError(message, xhr.status));
    };

    xhr.onerror = () => {
      reject(new ApiError("Unable to reach the SDSS backend server", 0));
    };

    const formData = new FormData();

    formData.append("file", file);

    // Sprint 3: Send document metadata
    if (metadata) {
      formData.append("collectionCode", metadata.collectionCode);

      if (metadata.title?.trim()) {
        formData.append("title", metadata.title.trim());
      }

      if (metadata.documentType?.trim()) {
        formData.append("documentType", metadata.documentType.trim());
      }

      if (metadata.externalReference?.trim()) {
        formData.append("externalReference", metadata.externalReference.trim());
      }

      if (metadata.subjectUserEmail?.trim()) {
        formData.append("subjectUserEmail", metadata.subjectUserEmail.trim());
      }
    }

    xhr.send(formData);
  });
}

export async function uploadDocument(
  file: File,
  onProgress?: (percent: number) => void,
  metadata?: UploadDocumentMetadata,
): Promise<DocumentRecord> {
  try {
    return await sendUploadXhr(file, getAccessToken(), onProgress, metadata);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      let refreshed;

      try {
        refreshed = await refreshSession();
        setAccessToken(refreshed.accessToken);
      } catch {
        throw err;
      }

      return await sendUploadXhr(
        file,
        refreshed.accessToken,
        onProgress,
        metadata,
      );
    }

    throw err;
  }
}

export async function downloadDocumentFile(
  id: string,
  fileName: string,
): Promise<void> {
  const execute = (token: string | null) => {
    const headers = new Headers();

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return fetch(`${API_BASE_URL}/api/v1/documents/${id}/file`, {
      headers,
      credentials: "include",
    });
  };

  let response = await execute(getAccessToken());

  if (response.status === 401) {
    try {
      const refreshed = await refreshSession();

      setAccessToken(refreshed.accessToken);

      response = await execute(refreshed.accessToken);
    } catch {
      // Fall through to error handling
    }
  }

  if (!response.ok) {
    let message = "Document download is blocked";

    try {
      const err = (await response.json()) as {
        message?: string;
      };

      if (err.message) {
        message = err.message;
      }
    } catch {
      // Keep fallback message
    }

    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = fileName;

  document.body.appendChild(anchor);

  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}
