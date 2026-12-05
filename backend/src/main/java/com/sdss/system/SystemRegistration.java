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
@Table(name = "system_registrations")
public class SystemRegistration {

    @Id
    private UUID id;

    @Column(name = "system_name", nullable = false, length = 120)
    private String systemName;

    @Column(name = "owning_department_id", nullable = false)
    private UUID owningDepartmentId;

    @Column(name = "responsible_person_name", nullable = false, length = 120)
    private String responsiblePersonName;

    @Column(name = "responsible_person_email", nullable = false, length = 255)
    private String responsiblePersonEmail;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String purpose;

    @Column(name = "webhook_url", length = 512)
    private String webhookUrl;

    @Column(name = "requested_by_user_id")
    private UUID requestedByUserId;

    @Column(name = "developer_user_id")
    private UUID developerUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private SystemRegistrationStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected SystemRegistration() {
    }

    public SystemRegistration(
            UUID id,
            String systemName,
            UUID owningDepartmentId,
            String responsiblePersonName,
            String responsiblePersonEmail,
            String purpose,
            String webhookUrl,
            UUID requestedByUserId,
            SystemRegistrationStatus status,
            Instant now
    ) {
        this.id = id;
        this.systemName = systemName;
        this.owningDepartmentId = owningDepartmentId;
        this.responsiblePersonName = responsiblePersonName;
        this.responsiblePersonEmail = responsiblePersonEmail;
        this.purpose = purpose;
        this.webhookUrl = webhookUrl;
        this.requestedByUserId = requestedByUserId;
        this.status = status;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public String getSystemName() {
        return systemName;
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

    public UUID getRequestedByUserId() {
        return requestedByUserId;
    }

    public void setRequestedByUserId(UUID requestedByUserId) {
        this.requestedByUserId = requestedByUserId;
    }

    public UUID getDeveloperUserId() {
        return developerUserId;
    }

    public void setDeveloperUserId(UUID developerUserId) {
        this.developerUserId = developerUserId;
    }

    public SystemRegistrationStatus getStatus() {
        return status;
    }

    public void setStatus(SystemRegistrationStatus status) {
        this.status = status;
        this.updatedAt = Instant.now();
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
