package com.sdss.notification;

import java.util.UUID;

public record NotificationMessage(
        UUID documentId,
        String referenceCode,
        String collectionCode,
        String status,
        String scanStatus,
        String eventType
) {
    public String body() {
        return "Document " + referenceCode + " (" + documentId + ") in " + collectionCode
                + " is " + status + " / " + scanStatus;
    }
}
