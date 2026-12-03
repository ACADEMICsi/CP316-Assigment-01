package com.sdss.notification;

public record EmailSendResult(
        boolean sent,
        String providerMessageId,
        String failureReason
) {
    public static EmailSendResult delivered(String providerMessageId) {
        return new EmailSendResult(true, providerMessageId, null);
    }

    public static EmailSendResult failed(String reason) {
        return new EmailSendResult(false, null, reason);
    }
}
