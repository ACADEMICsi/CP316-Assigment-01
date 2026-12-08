package com.sdss.document;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DocumentLinkRepository extends JpaRepository<DocumentLink, UUID> {
    List<DocumentLink> findByDocumentIdOrderByCreatedAtDesc(UUID documentId);
    List<DocumentLink> findByDocumentIdInOrderByCreatedAtDesc(Collection<UUID> documentIds);
    Optional<DocumentLink> findByIdAndDocumentId(UUID id, UUID documentId);
    Optional<DocumentLink> findByDocumentIdAndSystemNameIgnoreCaseAndRecordNumberIgnoreCase(
            UUID documentId,
            String systemName,
            String recordNumber
    );

    @Query("SELECT l.documentId, COUNT(l) FROM DocumentLink l WHERE l.documentId IN :documentIds GROUP BY l.documentId")
    List<Object[]> countByDocumentIds(@Param("documentIds") Collection<UUID> documentIds);
}
