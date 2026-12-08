package com.sdss.notification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_notifications")
public class UserNotification {

    @Id
    private UUID id;

    @Column(name = "recipient_user_id", nullable = false)
    private UUID recipientUserId;

    @Column(name = "sender_user_id")
    private UUID senderUserId;

    @Column(name = "event_type", nullable = false, length = 64)
    private String eventType;

    @Column(name = "title", nullable = false, length = 180)
    private String title;

    @Column(name = "message", nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(name = "link_url", length = 255)
    private String linkUrl;

    @Column(name = "document_id")
    private UUID documentId;

    @Column(name = "ntfy_topic", length = 120)
    private String ntfyTopic;

    @Column(name = "ntfy_delivered", nullable = false)
    private boolean ntfyDelivered;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected UserNotification() {
    }

    public UserNotification(
            UUID id,
            UUID recipientUserId,
            UUID senderUserId,
            String eventType,
            String title,
            String message,
            String linkUrl,
            UUID documentId,
            String ntfyTopic,
            boolean ntfyDelivered,
            Instant createdAt
    ) {
        this.id = id;
        this.recipientUserId = recipientUserId;
        this.senderUserId = senderUserId;
        this.eventType = eventType;
        this.title = title;
        this.message = message;
        this.linkUrl = linkUrl;
        this.documentId = documentId;
        this.ntfyTopic = ntfyTopic;
        this.ntfyDelivered = ntfyDelivered;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getRecipientUserId() { return recipientUserId; }
    public UUID getSenderUserId() { return senderUserId; }
    public String getEventType() { return eventType; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public String getLinkUrl() { return linkUrl; }
    public UUID getDocumentId() { return documentId; }
    public String getNtfyTopic() { return ntfyTopic; }
    public boolean isNtfyDelivered() { return ntfyDelivered; }
    public Instant getReadAt() { return readAt; }
    public Instant getCreatedAt() { return createdAt; }

    public void setNtfyDelivered(boolean ntfyDelivered) { this.ntfyDelivered = ntfyDelivered; }
    public void markRead(Instant now) {
        if (this.readAt == null) {
            this.readAt = now;
        }
    }
}
