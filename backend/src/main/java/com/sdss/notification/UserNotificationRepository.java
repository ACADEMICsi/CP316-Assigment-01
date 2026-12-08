package com.sdss.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserNotificationRepository extends JpaRepository<UserNotification, UUID> {

    List<UserNotification> findTop50ByRecipientUserIdOrderByCreatedAtDesc(UUID recipientUserId);

    List<UserNotification> findByRecipientUserIdAndReadAtIsNull(UUID recipientUserId);

    long countByRecipientUserIdAndReadAtIsNull(UUID recipientUserId);

    Optional<UserNotification> findByIdAndRecipientUserId(UUID id, UUID recipientUserId);
}
