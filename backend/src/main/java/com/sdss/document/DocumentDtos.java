package com.sdss.document;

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
                boolean redactExtractedText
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

    public record DocumentDownloadPayload(
            Resource resource,
            String originalFileName,
            String mimeType,
            long sizeBytes
    ) {
    }
}
