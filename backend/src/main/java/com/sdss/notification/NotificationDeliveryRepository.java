package com.sdss.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface NotificationDeliveryRepository extends JpaRepository<NotificationDelivery, UUID> {
    List<NotificationDelivery> findTop100ByOrderByCreatedAtDesc();
    List<NotificationDelivery> findTop100ByChannelAndApiClientIdInOrderByCreatedAtDesc(
            DeliveryChannel channel, Collection<UUID> apiClientIds);
}
