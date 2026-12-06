package com.sdss.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationDeliveryRepository extends JpaRepository<NotificationDelivery, UUID> {
    List<NotificationDelivery> findTop100ByOrderByCreatedAtDesc();
    List<NotificationDelivery> findTop100ByChannelAndApiClientIdInOrderByCreatedAtDesc(
            DeliveryChannel channel, Collection<UUID> apiClientIds);
    List<NotificationDelivery> findTop50ByStatusOrderByCreatedAtDesc(DeliveryStatus status);
    Optional<NotificationDelivery> findTop1ByDocumentIdAndChannelOrderByCreatedAtDesc(UUID documentId, DeliveryChannel channel);
    long countByStatus(DeliveryStatus status);
}
