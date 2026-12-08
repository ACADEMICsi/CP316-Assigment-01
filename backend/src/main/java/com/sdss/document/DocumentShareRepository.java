package com.sdss.document;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DocumentShareRepository extends JpaRepository<DocumentShare, UUID> {

    List<DocumentShare> findByDocumentIdOrderByCreatedAtDesc(UUID documentId);

    List<DocumentShare> findBySharedWithUserId(UUID sharedWithUserId);

    Optional<DocumentShare> findByDocumentIdAndSharedWithUserId(UUID documentId, UUID sharedWithUserId);
}
