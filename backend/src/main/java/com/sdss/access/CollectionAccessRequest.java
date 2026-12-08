package com.sdss.access;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "collection_access_requests")
public class CollectionAccessRequest {

    @Id
    private UUID id;

    @Column(name = "requester_user_id", nullable = false)
    private UUID requesterUserId;

    @Column(name = "requester_department_id")
    private UUID requesterDepartmentId;

    @Column(name = "collection_id", nullable = false)
    private UUID collectionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "permission", nullable = false, length = 20)
    private AccessPermission permission;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_scope", nullable = false, length = 20)
    private AccessRequestScope targetScope;

    @Column(name = "reason", nullable = false, columnDefinition = "TEXT")
    private String reason;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private AccessRequestStatus status;

    @Column(name = "decided_by_user_id")
    private UUID decidedByUserId;

    @Column(name = "decision_note", columnDefinition = "TEXT")
    private String decisionNote;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected CollectionAccessRequest() {
    }

    public CollectionAccessRequest(
            UUID id,
            UUID requesterUserId,
            UUID requesterDepartmentId,
            UUID collectionId,
            AccessPermission permission,
            AccessRequestScope targetScope,
            String reason,
            Instant expiresAt,
            Instant createdAt
    ) {
        this.id = id;
        this.requesterUserId = requesterUserId;
        this.requesterDepartmentId = requesterDepartmentId;
        this.collectionId = collectionId;
        this.permission = permission;
        this.targetScope = targetScope;
        this.reason = reason;
        this.expiresAt = expiresAt;
        this.status = AccessRequestStatus.PENDING;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getRequesterUserId() { return requesterUserId; }
    public UUID getRequesterDepartmentId() { return requesterDepartmentId; }
    public UUID getCollectionId() { return collectionId; }
    public AccessPermission getPermission() { return permission; }
    public AccessRequestScope getTargetScope() { return targetScope; }
    public String getReason() { return reason; }
    public Instant getExpiresAt() { return expiresAt; }
    public AccessRequestStatus getStatus() { return status; }
    public UUID getDecidedByUserId() { return decidedByUserId; }
    public String getDecisionNote() { return decisionNote; }
    public Instant getDecidedAt() { return decidedAt; }
    public Instant getCreatedAt() { return createdAt; }

    public void decide(AccessRequestStatus nextStatus, UUID deciderUserId, String note, Instant now) {
        this.status = nextStatus;
        this.decidedByUserId = deciderUserId;
        this.decisionNote = note;
        this.decidedAt = now;
    }
}
