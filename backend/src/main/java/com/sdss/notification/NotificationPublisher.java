package com.sdss.notification;

public interface NotificationPublisher {
    DeliveryResult publish(NotificationMessage message);

    default DeliveryResult publishToTopic(String topic, String title, String body, String priority, String tags) {
        return DeliveryResult.sent(200);
    }
}
