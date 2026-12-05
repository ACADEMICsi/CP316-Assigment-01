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
@Table(name = "access_grants")
public class AccessGrant {

    @Id
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "principal_type", nullable = false, length = 20)
    private PrincipalType principalType;

    @Column(name = "principal_id", nullable = false)
    private UUID principalId;

    @Column(name = "collection_id", nullable = false)
    private UUID collectionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AccessPermission permission;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "granted_by_user_id")
    private UUID grantedByUserId;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AccessGrant() {
    }

    public AccessGrant(
            UUID id,
            PrincipalType principalType,
            UUID principalId,
            UUID collectionId,
            AccessPermission permission,
            Instant expiresAt,
            UUID grantedByUserId,
            String reason,
            Instant createdAt
    ) {
        this.id = id;
        this.principalType = principalType;
        this.principalId = principalId;
        this.collectionId = collectionId;
        this.permission = permission;
        this.expiresAt = expiresAt;
        this.grantedByUserId = grantedByUserId;
        this.reason = reason;
        this.createdAt = createdAt;
    }

    public boolean isActiveAt(Instant now) {
        return expiresAt == null || expiresAt.isAfter(now);
    }

    public UUID getId() {
        return id;
    }

    public PrincipalType getPrincipalType() {
        return principalType;
    }

    public UUID getPrincipalId() {
        return principalId;
    }

    public UUID getCollectionId() {
        return collectionId;
    }

    public AccessPermission getPermission() {
        return permission;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(Instant expiresAt) {
        this.expiresAt = expiresAt;
    }

    public UUID getGrantedByUserId() {
        return grantedByUserId;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
