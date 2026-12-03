package com.sdss.notification;

public interface EmailSender {
    EmailSendResult send(String toEmail, String subject, String htmlBody, String textBody);
}
