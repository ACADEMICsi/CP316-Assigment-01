package com.sdss.document;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.UUID;

public interface DocumentRepository extends JpaRepository<Document, UUID>, JpaSpecificationExecutor<Document> {
    List<Document> findAllByOrderByCreatedAtDesc();
    List<Document> findByOwnerUserIdOrderByCreatedAtDesc(UUID ownerUserId);
    List<Document> findByStatusOrderByCreatedAtDesc(DocumentStatus status);
    List<Document> findByOwnerUserIdAndStatusOrderByCreatedAtDesc(UUID ownerUserId, DocumentStatus status);
    List<Document> findByStatusAndExtractionMethodOrderByCreatedAtDesc(DocumentStatus status, ExtractionMethod extractionMethod);
    long countByStatus(DocumentStatus status);
    long countByStatusAndExtractionMethod(DocumentStatus status, ExtractionMethod extractionMethod);
}
