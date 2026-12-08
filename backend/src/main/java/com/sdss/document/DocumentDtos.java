package com.sdss.document;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.core.io.Resource;

import java.time.Instant;
import java.util.UUID;

public final class DocumentDtos {

    private DocumentDtos() {
    }

    public record DocumentResponse(
            UUID id,
            String referenceCode,
            UUID ownerUserId,
            String ownerName,
            String ownerDepartment,
            UUID apiClientId,
            String apiClientName,
            UUID collectionId,
            String collectionCode,
            String collectionName,
            String title,
            String documentType,
            String externalReference,
            UUID subjectUserId,
            String checksum,
            String originalFileName,
            String fileExtension,
            String mimeType,
            long sizeBytes,
            DocumentStatus status,
            ScanStatus scanStatus,
            String scanDetails,
            ExtractionMethod extractionMethod,
            String extractedText,
            String storageZone,
            boolean downloadable,
            long linkCount,
            String notificationStatus,
            Instant notificationSentAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static DocumentResponse from(
                Document doc,
                String ownerName,
                String ownerDepartment,
                String apiClientName,
                String collectionCode,
                String collectionName,
                boolean redactExtractedText,
                long linkCount
        ) {
            return from(
                    doc,
                    ownerName,
                    ownerDepartment,
                    apiClientName,
                    collectionCode,
                    collectionName,
                    redactExtractedText,
                    linkCount,
                    null,
                    null
            );
        }

        public static DocumentResponse from(
                Document doc,
                String ownerName,
                String ownerDepartment,
                String apiClientName,
                String collectionCode,
                String collectionName,
                boolean redactExtractedText,
                long linkCount,
                String notificationStatus,
                Instant notificationSentAt
        ) {
            String zone = switch (doc.getStatus()) {
                case ACCEPTED -> "CLEAN_VAULT";
                case REJECTED -> "PURGED";
                case RECEIVED, PENDING_SCAN -> "QUARANTINE";
            };
            String ext = "";
            int dot = doc.getOriginalFileName().lastIndexOf('.');
            if (dot >= 0 && dot < doc.getOriginalFileName().length() - 1) {
                ext = doc.getOriginalFileName().substring(dot + 1).toUpperCase();
            }
            boolean canDownload = !redactExtractedText
                    && doc.getStatus() == DocumentStatus.ACCEPTED
                    && doc.getStoredPath() != null;
            return new DocumentResponse(
                    doc.getId(),
                    doc.getReferenceCode(),
                    doc.getOwnerUserId(),
                    ownerName,
                    ownerDepartment,
                    doc.getApiClientId(),
                    apiClientName,
                    doc.getCollectionId(),
                    collectionCode,
                    collectionName,
                    doc.getTitle(),
                    doc.getDocumentType(),
                    doc.getExternalReference(),
                    doc.getSubjectUserId(),
                    doc.getChecksum(),
                    doc.getOriginalFileName(),
                    ext,
                    doc.getMimeType(),
                    doc.getSizeBytes(),
                    doc.getStatus(),
                    doc.getScanStatus(),
                    doc.getScanDetails(),
                    doc.getExtractionMethod(),
                    redactExtractedText ? null : doc.getExtractedText(),
                    zone,
                    canDownload,
                    linkCount,
                    notificationStatus,
                    notificationSentAt,
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }

    public record ExtractedTextResponse(
            UUID documentId,
            String referenceCode,
            UUID collectionId,
            String collectionCode,
            String collectionName,
            String originalFileName,
            String title,
            String externalReference,
            DocumentStatus status,
            ScanStatus scanStatus,
            ExtractionMethod extractionMethod,
            String extractedText,
            int characterCount,
            String checksum,
            Instant updatedAt
    ) {
    }

    public record CreateLinkRequest(
            @Size(max = 120) String systemName,
            @NotBlank @Size(max = 120) String recordNumber,
            @Size(max = 500) String note
    ) {
    }

    public record DocumentLinkResponse(
            UUID id,
            UUID documentId,
            String systemName,
            String recordNumber,
            String note,
            String createdByActor,
            Instant createdAt
    ) {
        public static DocumentLinkResponse from(DocumentLink link) {
            return new DocumentLinkResponse(
                    link.getId(),
                    link.getDocumentId(),
                    link.getSystemName(),
                    link.getRecordNumber(),
                    link.getNote(),
                    link.getCreatedByActor(),
                    link.getCreatedAt()
            );
        }
    }

    public record UpdateDocumentRequest(
            @Size(max = 255) String title,
            @Size(max = 80) String documentType,
            @Size(max = 120) String externalReference,
            @Size(max = 60) String collectionCode
    ) {
    }

    public record DocumentDownloadPayload(
            Resource resource,
            String originalFileName,
            String mimeType,
            long sizeBytes
    ) {
    }

    public record CreateShareRequest(
            UUID recipientUserId,
            @Size(max = 255) String recipientEmail,
            @Size(max = 500) String note,
            Instant expiresAt
    ) {
    }

    public record DocumentShareResponse(
            UUID id,
            UUID documentId,
            UUID recipientUserId,
            String recipientName,
            String recipientEmail,
            String recipientDepartment,
            UUID sharedByUserId,
            String sharedByName,
            String sharedByDepartment,
            String note,
            Instant expiresAt,
            boolean active,
            boolean callerCanRevoke,
            Instant createdAt
    ) {
    }

    public record LinkSystemOption(
            String name,
            String departmentName,
            boolean connectedToCollection,
            boolean registered
    ) {
    }

    public record LinkRecordOption(
            String recordNumber,
            String systemName,
            UUID documentId,
            String documentTitle,
            String collectionName,
            boolean sharedWithMe
    ) {
    }

    public record LinkOptionsResponse(
            java.util.List<LinkSystemOption> systems,
            java.util.List<LinkRecordOption> records
    ) {
    }
}
