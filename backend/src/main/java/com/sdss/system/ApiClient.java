package com.sdss.system;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "api_clients")
public class ApiClient {

    @Id
    private UUID id;

    @Column(name = "registration_id")
    private UUID registrationId;

    @Column(name = "developer_user_id")
    private UUID developerUserId;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(name = "owning_department_id", nullable = false)
    private UUID owningDepartmentId;

    @Column(name = "responsible_person_name", nullable = false, length = 120)
    private String responsiblePersonName;

    @Column(name = "responsible_person_email", nullable = false, length = 255)
    private String responsiblePersonEmail;

    @Column(columnDefinition = "TEXT")
    private String purpose;

    @Column(name = "webhook_url", length = 512)
    private String webhookUrl;

    @Column(name = "webhook_secret_encrypted", length = 512)
    private String webhookSecretEncrypted;

    @Column(name = "key_prefix", nullable = false, length = 24)
    private String keyPrefix;

    @Column(name = "key_hash", nullable = false, unique = true, length = 64)
    private String keyHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ApiClientStatus status;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "last_used_at")
    private Instant lastUsedAt;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    protected ApiClient() {
    }

    public ApiClient(
            UUID id,
            UUID registrationId,
            String name,
            UUID owningDepartmentId,
            String responsiblePersonName,
            String responsiblePersonEmail,
            String purpose,
            String webhookUrl,
            String keyPrefix,
            String keyHash,
            ApiClientStatus status,
            Instant expiresAt,
            UUID createdByUserId,
            Instant createdAt
    ) {
        this.id = id;
        this.registrationId = registrationId;
        this.name = name;
        this.owningDepartmentId = owningDepartmentId;
        this.responsiblePersonName = responsiblePersonName;
        this.responsiblePersonEmail = responsiblePersonEmail;
        this.purpose = purpose;
        this.webhookUrl = webhookUrl;
        this.keyPrefix = keyPrefix;
        this.keyHash = keyHash;
        this.status = status;
        this.expiresAt = expiresAt;
        this.createdByUserId = createdByUserId;
        this.createdAt = createdAt;
    }

    public boolean isUsableAt(Instant now) {
        return status == ApiClientStatus.ACTIVE && expiresAt != null && expiresAt.isAfter(now);
    }

    public UUID getId() {
        return id;
    }

    public UUID getRegistrationId() {
        return registrationId;
    }

    public UUID getDeveloperUserId() {
        return developerUserId;
    }

    public void setDeveloperUserId(UUID developerUserId) {
        this.developerUserId = developerUserId;
    }

    public String getName() {
        return name;
    }

    public UUID getOwningDepartmentId() {
        return owningDepartmentId;
    }

    public String getResponsiblePersonName() {
        return responsiblePersonName;
    }

    public String getResponsiblePersonEmail() {
        return responsiblePersonEmail;
    }

    public String getPurpose() {
        return purpose;
    }

    public String getWebhookUrl() {
        return webhookUrl;
    }

    public String getWebhookSecretEncrypted() { return webhookSecretEncrypted; }

    public void setWebhookSecretEncrypted(String webhookSecretEncrypted) {
        this.webhookSecretEncrypted = webhookSecretEncrypted;
    }

    public String getKeyPrefix() {
        return keyPrefix;
    }

    public void setKeyPrefix(String keyPrefix) {
        this.keyPrefix = keyPrefix;
    }

    public String getKeyHash() {
        return keyHash;
    }

    public void setKeyHash(String keyHash) {
        this.keyHash = keyHash;
    }

    public ApiClientStatus getStatus() {
        return status;
    }

    public void setStatus(ApiClientStatus status) {
        this.status = status;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(Instant expiresAt) {
        this.expiresAt = expiresAt;
    }

    public Instant getLastUsedAt() {
        return lastUsedAt;
    }

    public void setLastUsedAt(Instant lastUsedAt) {
        this.lastUsedAt = lastUsedAt;
    }

    public UUID getCreatedByUserId() {
        return createdByUserId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public void setRevokedAt(Instant revokedAt) {
        this.revokedAt = revokedAt;
    }
}
