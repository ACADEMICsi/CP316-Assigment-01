package com.sdss.notification;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class UserNotificationDtos {

    private UserNotificationDtos() {
    }

    public record UserNotificationItem(
            UUID id,
            String eventType,
            String title,
            String message,
            String linkUrl,
            UUID documentId,
            String senderName,
            String senderDepartment,
            boolean ntfyDelivered,
            boolean read,
            Instant readAt,
            Instant createdAt
    ) {
    }

    public record UserNotificationFeed(
            long unreadCount,
            List<UserNotificationItem> notifications
    ) {
    }
}
