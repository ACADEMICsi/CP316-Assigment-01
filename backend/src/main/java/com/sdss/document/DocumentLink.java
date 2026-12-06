package com.sdss.document;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_links")
public class DocumentLink {

    @Id
    private UUID id;

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Column(name = "system_name", nullable = false, length = 120)
    private String systemName;

    @Column(name = "record_number", nullable = false, length = 120)
    private String recordNumber;

    @Column(length = 500)
    private String note;

    @Column(name = "created_by_actor", nullable = false, length = 255)
    private String createdByActor;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DocumentLink() {
    }

    public DocumentLink(
            UUID id,
            UUID documentId,
            String systemName,
            String recordNumber,
            String note,
            String createdByActor,
            Instant createdAt
    ) {
        this.id = id;
        this.documentId = documentId;
        this.systemName = systemName;
        this.recordNumber = recordNumber;
        this.note = note;
        this.createdByActor = createdByActor;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public UUID getDocumentId() {
        return documentId;
    }

    public String getSystemName() {
        return systemName;
    }

    public String getRecordNumber() {
        return recordNumber;
    }

    public String getNote() {
        return note;
    }

    public String getCreatedByActor() {
        return createdByActor;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
