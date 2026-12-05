package com.sdss.system;

import com.sdss.access.AccessPermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "system_registration_grants")
public class SystemRegistrationGrant {

    @Id
    private UUID id;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "collection_id", nullable = false)
    private UUID collectionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AccessPermission permission;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private GrantDecisionStatus decision;

    @Column(name = "decided_by_user_id")
    private UUID decidedByUserId;

    @Column(name = "decision_note", columnDefinition = "TEXT")
    private String decisionNote;

    @Column(name = "decided_at")
    private Instant decidedAt;

    protected SystemRegistrationGrant() {
    }

    public SystemRegistrationGrant(
            UUID id,
            UUID registrationId,
            UUID collectionId,
            AccessPermission permission
    ) {
        this.id = id;
        this.registrationId = registrationId;
        this.collectionId = collectionId;
        this.permission = permission;
        this.decision = GrantDecisionStatus.PENDING;
    }

    public UUID getId() {
        return id;
    }

    public UUID getRegistrationId() {
        return registrationId;
    }

    public UUID getCollectionId() {
        return collectionId;
    }

    public AccessPermission getPermission() {
        return permission;
    }

    public GrantDecisionStatus getDecision() {
        return decision;
    }

    public void decide(GrantDecisionStatus decision, UUID decidedByUserId, String note, Instant now) {
        this.decision = decision;
        this.decidedByUserId = decidedByUserId;
        this.decisionNote = note;
        this.decidedAt = now;
    }

    public UUID getDecidedByUserId() {
        return decidedByUserId;
    }

    public String getDecisionNote() {
        return decisionNote;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }
}
