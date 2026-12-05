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
        public static DocumentResponse from(Document doc, String ownerName, String ownerDepartment) {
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
            boolean canDownload = doc.getStatus() == DocumentStatus.ACCEPTED && doc.getStoredPath() != null;
            return new DocumentResponse(
                    doc.getId(),
                    doc.getReferenceCode(),
                    doc.getOwnerUserId(),
                    ownerName,
                    ownerDepartment,
                    doc.getOriginalFileName(),
                    ext,
                    doc.getMimeType(),
                    doc.getSizeBytes(),
                    doc.getStatus(),
                    doc.getScanStatus(),
                    doc.getScanDetails(),
                    doc.getExtractionMethod(),
                    doc.getExtractedText(),
                    zone,
                    canDownload,
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }

    public record DocumentDownloadPayload(
            Resource resource,
            String originalFileName,
            String mimeType,
            long sizeBytes
    ) {
    }
}
