package com.sdss.notification;

public interface NotificationPublisher {
    DeliveryResult publish(NotificationMessage message);
}
