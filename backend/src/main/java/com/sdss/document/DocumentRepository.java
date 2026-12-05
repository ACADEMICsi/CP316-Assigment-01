package com.sdss.document;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DocumentRepository extends JpaRepository<Document, UUID> {
    List<Document> findAllByOrderByCreatedAtDesc();
    List<Document> findByOwnerUserIdOrderByCreatedAtDesc(UUID ownerUserId);
    List<Document> findByStatusOrderByCreatedAtDesc(DocumentStatus status);
    List<Document> findByOwnerUserIdAndStatusOrderByCreatedAtDesc(UUID ownerUserId, DocumentStatus status);
}
