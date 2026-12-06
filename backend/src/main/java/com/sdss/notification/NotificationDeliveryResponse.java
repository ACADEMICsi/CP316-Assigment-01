package com.sdss.notification;

import java.time.Instant;
import java.util.UUID;

public record NotificationDeliveryResponse(
        UUID id, DeliveryChannel channel, UUID documentId, UUID apiClientId, String target,
        String eventType, DeliveryStatus status, Integer httpStatus, String errorMessage,
        int attemptCount, Instant createdAt
) {
    public static NotificationDeliveryResponse from(NotificationDelivery delivery) {
        return new NotificationDeliveryResponse(delivery.getId(), delivery.getChannel(), delivery.getDocumentId(),
                delivery.getApiClientId(), delivery.getTarget(), delivery.getEventType(), delivery.getStatus(),
                delivery.getHttpStatus(), delivery.getErrorMessage(), delivery.getAttemptCount(), delivery.getCreatedAt());
    }
}
