package com.sdss.notification;

import com.sdss.common.error.ApiException;
import com.sdss.user.User;
import com.sdss.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

/**
 * Manages targeted per-user notifications backed by ntfy (private per-user topics)
 * and delivered in real time to the specific authenticated recipient's browser via SSE.
 */
@Service
public class UserNotificationService {

    private static final Logger log = LoggerFactory.getLogger(UserNotificationService.class);
    private static final long SSE_TIMEOUT_MS = 30L * 60L * 1000L;

    private final UserNotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final NotificationPublisher publisher;
    private final String topicPrefix;
    private final Map<UUID, CopyOnWriteArrayList<SseEmitter>> emittersByUser = new ConcurrentHashMap<>();

    public UserNotificationService(
            UserNotificationRepository notificationRepository,
            UserRepository userRepository,
            NotificationPublisher publisher,
            @Value("${sdss.ntfy.user-topic-prefix:sdss-user}") String topicPrefix
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.publisher = publisher;
        this.topicPrefix = (topicPrefix == null || topicPrefix.isBlank()) ? "sdss-user" : topicPrefix.trim();
    }

    @Transactional
    public UserNotificationDtos.UserNotificationItem notifyUser(
            UUID recipientUserId,
            UUID senderUserId,
            String eventType,
            String title,
            String message,
            String linkUrl,
            UUID documentId
    ) {
        String userTopic = topicForUser(recipientUserId);
        boolean delivered = false;
        try {
            DeliveryResult result = publisher.publishToTopic(userTopic, title, message, "default", tagsFor(eventType));
            delivered = result != null && result.sent();
        } catch (Exception ex) {
            log.warn("Per-user ntfy publish failed for recipient {}: {}", recipientUserId, ex.getMessage());
        }

        UserNotification saved = notificationRepository.save(new UserNotification(
                UUID.randomUUID(),
                recipientUserId,
                senderUserId,
                eventType,
                title,
                message,
                linkUrl,
                documentId,
                userTopic,
                delivered,
                Instant.now()
        ));

        User sender = senderUserId != null ? userRepository.findById(senderUserId).orElse(null) : null;
        UserNotificationDtos.UserNotificationItem dto = toItem(saved, sender);
        pushToBrowser(recipientUserId, dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public UserNotificationDtos.UserNotificationFeed listForUser(UUID recipientUserId) {
        List<UserNotification> rows = notificationRepository.findTop50ByRecipientUserIdOrderByCreatedAtDesc(recipientUserId);
        long unread = notificationRepository.countByRecipientUserIdAndReadAtIsNull(recipientUserId);
        Set<UUID> senderIds = rows.stream()
                .map(UserNotification::getSenderUserId)
                .filter(id -> id != null)
                .collect(Collectors.toSet());
        Map<UUID, User> senders = senderIds.isEmpty()
                ? Map.of()
                : userRepository.findAllById(senderIds).stream().collect(Collectors.toMap(User::getId, u -> u));

        List<UserNotificationDtos.UserNotificationItem> items = rows.stream()
                .map(n -> toItem(n, n.getSenderUserId() != null ? senders.get(n.getSenderUserId()) : null))
                .toList();
        return new UserNotificationDtos.UserNotificationFeed(unread, items);
    }

    @Transactional
    public UserNotificationDtos.UserNotificationItem markRead(UUID notificationId, UUID recipientUserId) {
        UserNotification n = notificationRepository.findByIdAndRecipientUserId(notificationId, recipientUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found"));
        n.markRead(Instant.now());
        notificationRepository.save(n);
        User sender = n.getSenderUserId() != null ? userRepository.findById(n.getSenderUserId()).orElse(null) : null;
        return toItem(n, sender);
    }

    @Transactional
    public void markAllRead(UUID recipientUserId) {
        Instant now = Instant.now();
        List<UserNotification> unread = notificationRepository.findByRecipientUserIdAndReadAtIsNull(recipientUserId);
        if (unread.isEmpty()) {
            return;
        }
        for (UserNotification n : unread) {
            n.markRead(now);
        }
        notificationRepository.saveAll(unread);
    }

    public SseEmitter subscribe(UUID recipientUserId) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MS);
        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.computeIfAbsent(
                recipientUserId, k -> new CopyOnWriteArrayList<>()
        );
        list.add(emitter);

        Runnable cleanup = () -> removeEmitter(recipientUserId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(ex -> cleanup.run());

        try {
            long unread = notificationRepository.countByRecipientUserIdAndReadAtIsNull(recipientUserId);
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("unreadCount", unread, "topic", topicForUser(recipientUserId)), MediaType.APPLICATION_JSON));
        } catch (IOException ex) {
            cleanup.run();
        }
        return emitter;
    }

    public String topicForUser(UUID userId) {
        return topicPrefix + "-" + userId.toString().replace("-", "").substring(0, 16);
    }

    private void pushToBrowser(UUID recipientUserId, UserNotificationDtos.UserNotificationItem dto) {
        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.get(recipientUserId);
        if (list == null || list.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event()
                        .id(dto.id().toString())
                        .name("notification")
                        .data(dto, MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException ex) {
                removeEmitter(recipientUserId, emitter);
            }
        }
    }

    private void removeEmitter(UUID userId, SseEmitter emitter) {
        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.get(userId);
        if (list != null) {
            list.remove(emitter);
            if (list.isEmpty()) {
                emittersByUser.remove(userId, list);
            }
        }
    }

    private UserNotificationDtos.UserNotificationItem toItem(UserNotification n, User sender) {
        return new UserNotificationDtos.UserNotificationItem(
                n.getId(),
                n.getEventType(),
                n.getTitle(),
                n.getMessage(),
                n.getLinkUrl(),
                n.getDocumentId(),
                sender != null ? sender.getName() : null,
                sender != null ? sender.getDepartment() : null,
                n.isNtfyDelivered(),
                n.getReadAt() != null,
                n.getReadAt(),
                n.getCreatedAt()
        );
    }

    private String tagsFor(String eventType) {
        if (eventType == null) return "bell";
        return switch (eventType) {
            case "DOCUMENT_SHARED" -> "page_facing_up";
            case "ACCESS_REQUEST_SUBMITTED" -> "key";
            case "ACCESS_REQUEST_APPROVED" -> "white_check_mark";
            case "ACCESS_REQUEST_DENIED" -> "no_entry";
            default -> "bell";
        };
    }
}
