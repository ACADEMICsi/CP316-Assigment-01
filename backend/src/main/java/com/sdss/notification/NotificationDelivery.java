package com.sdss.notification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_deliveries")
public class NotificationDelivery {
    @Id
    private UUID id;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private DeliveryChannel channel;
    @Column(name = "document_id", nullable = false)
    private UUID documentId;
    @Column(name = "api_client_id")
    private UUID apiClientId;
    @Column(nullable = false, length = 512)
    private String target;
    @Column(name = "event_type", nullable = false, length = 64)
    private String eventType;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private DeliveryStatus status;
    @Column(name = "http_status")
    private Integer httpStatus;
    @Column(name = "error_message", length = 512)
    private String errorMessage;
    @Column(name = "attempt_count", nullable = false)
    private int attemptCount = 1;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected NotificationDelivery() { }

    public NotificationDelivery(DeliveryChannel channel, UUID documentId, UUID apiClientId, String target,
            String eventType, DeliveryResult result) {
        this(channel, documentId, apiClientId, target, eventType, result, 1);
    }

    public NotificationDelivery(DeliveryChannel channel, UUID documentId, UUID apiClientId, String target,
            String eventType, DeliveryResult result, int attemptCount) {
        this.id = UUID.randomUUID();
        this.channel = channel;
        this.documentId = documentId;
        this.apiClientId = apiClientId;
        this.target = target;
        this.eventType = eventType;
        this.status = result.sent() ? DeliveryStatus.SENT : DeliveryStatus.FAILED;
        this.httpStatus = result.httpStatus();
        this.errorMessage = result.errorMessage();
        this.attemptCount = Math.max(1, attemptCount);
        this.createdAt = Instant.now();
    }

    public void applyRetryResult(DeliveryResult result, int additionalAttempts) {
        this.attemptCount += Math.max(1, additionalAttempts);
        this.status = result.sent() ? DeliveryStatus.SENT : DeliveryStatus.FAILED;
        this.httpStatus = result.httpStatus();
        this.errorMessage = result.errorMessage();
    }

    public UUID getId() { return id; }
    public DeliveryChannel getChannel() { return channel; }
    public UUID getDocumentId() { return documentId; }
    public UUID getApiClientId() { return apiClientId; }
    public String getTarget() { return target; }
    public String getEventType() { return eventType; }
    public DeliveryStatus getStatus() { return status; }
    public Integer getHttpStatus() { return httpStatus; }
    public String getErrorMessage() { return errorMessage; }
    public int getAttemptCount() { return attemptCount; }
    public Instant getCreatedAt() { return createdAt; }
}
