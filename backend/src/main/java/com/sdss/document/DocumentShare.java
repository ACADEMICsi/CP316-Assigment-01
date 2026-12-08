package com.sdss.document;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_shares")
public class DocumentShare {

    @Id
    private UUID id;

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Column(name = "shared_with_user_id", nullable = false)
    private UUID sharedWithUserId;

    @Column(name = "shared_by_user_id", nullable = false)
    private UUID sharedByUserId;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected DocumentShare() {
    }

    public DocumentShare(
            UUID id,
            UUID documentId,
            UUID sharedWithUserId,
            UUID sharedByUserId,
            String note,
            Instant expiresAt,
            Instant createdAt
    ) {
        this.id = id;
        this.documentId = documentId;
        this.sharedWithUserId = sharedWithUserId;
        this.sharedByUserId = sharedByUserId;
        this.note = note;
        this.expiresAt = expiresAt;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getDocumentId() { return documentId; }
    public UUID getSharedWithUserId() { return sharedWithUserId; }
    public UUID getSharedByUserId() { return sharedByUserId; }
    public String getNote() { return note; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getCreatedAt() { return createdAt; }

    public void setSharedByUserId(UUID sharedByUserId) { this.sharedByUserId = sharedByUserId; }
    public void setNote(String note) { this.note = note; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }

    public boolean isActiveAt(Instant now) {
        return expiresAt == null || expiresAt.isAfter(now);
    }
}
