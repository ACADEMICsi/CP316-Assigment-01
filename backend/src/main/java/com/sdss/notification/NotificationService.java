package com.sdss.notification;

import com.sdss.access.DocumentCollection;
import com.sdss.access.DocumentCollectionRepository;
import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiException;
import com.sdss.common.health.HealthDtos;
import com.sdss.document.Document;
import com.sdss.document.DocumentRepository;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final NotificationPublisher publisher;
    private final WebhookDispatcher webhookDispatcher;
    private final ApiClientRepository apiClientRepository;
    private final NotificationDeliveryRepository deliveryRepository;
    private final AuditService auditService;
    private final DocumentRepository documentRepository;
    private final DocumentCollectionRepository collectionRepository;
    private final String topic;
    private final int webhookMaxAttempts;
    private final long webhookRetryBackoffMs;

    @Autowired
    public NotificationService(
            NotificationPublisher publisher,
            WebhookDispatcher webhookDispatcher,
            ApiClientRepository apiClientRepository,
            NotificationDeliveryRepository deliveryRepository,
            AuditService auditService,
            DocumentRepository documentRepository,
            DocumentCollectionRepository collectionRepository,
            @Value("${sdss.ntfy.topic:sdss-notifications}") String topic,
            @Value("${sdss.webhook.max-attempts:3}") int webhookMaxAttempts,
            @Value("${sdss.webhook.retry-backoff-ms:250}") long webhookRetryBackoffMs
    ) {
        this.publisher = publisher;
        this.webhookDispatcher = webhookDispatcher;
        this.apiClientRepository = apiClientRepository;
        this.deliveryRepository = deliveryRepository;
        this.auditService = auditService;
        this.documentRepository = documentRepository;
        this.collectionRepository = collectionRepository;
        this.topic = topic;
        this.webhookMaxAttempts = Math.max(1, Math.min(webhookMaxAttempts, 5));
        this.webhookRetryBackoffMs = Math.max(0, webhookRetryBackoffMs);
    }

    public NotificationService(NotificationPublisher publisher, WebhookDispatcher webhookDispatcher,
            ApiClientRepository apiClientRepository, NotificationDeliveryRepository deliveryRepository,
            AuditService auditService, String topic) {
        this(publisher, webhookDispatcher, apiClientRepository, deliveryRepository, auditService,
                null, null, topic, 3, 0);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void publishLifecycle(Document document, String collectionCode, String eventType) {
        NotificationMessage message = new NotificationMessage(document.getId(), document.getReferenceCode(),
                collectionCode, document.getStatus().name(), document.getScanStatus().name(), eventType);
        DeliveryResult ntfyResult = safePublish(message);
        record(DeliveryChannel.NTFY, document.getId(), null, topic, eventType, ntfyResult, 1);

        UUID clientId = document.getApiClientId();
        if (clientId == null) return;
        ApiClient client = apiClientRepository.findById(clientId).orElse(null);
        if (client == null || !client.isUsableAt(Instant.now()) || !isHttpUrl(client.getWebhookUrl())) return;

        AttemptOutcome webhookOutcome = dispatchWebhookWithRetries(client, document, collectionCode, eventType);
        record(DeliveryChannel.WEBHOOK, document.getId(), client.getId(),
                safeWebhookTarget(client.getWebhookUrl()), eventType, webhookOutcome.result(), webhookOutcome.attempts());
    }

    @Transactional
    public NotificationDeliveryResponse retryDelivery(UUID deliveryId, String actor) {
        NotificationDelivery delivery = deliveryRepository.findById(deliveryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification delivery not found"));
        if (delivery.getStatus() == DeliveryStatus.SENT) {
            return NotificationDeliveryResponse.from(delivery);
        }
        if (documentRepository == null || collectionRepository == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Retry dependencies are not configured");
        }
        Document document = documentRepository.findById(delivery.getDocumentId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Associated document no longer exists"));
        String collectionCode = document.getCollectionId() == null ? "UNKNOWN"
                : collectionRepository.findById(document.getCollectionId())
                        .map(DocumentCollection::getCode)
                        .orElse("UNKNOWN");

        DeliveryResult result;
        int attempts = 1;
        if (delivery.getChannel() == DeliveryChannel.NTFY) {
            NotificationMessage message = new NotificationMessage(
                    document.getId(),
                    document.getReferenceCode(),
                    collectionCode,
                    document.getStatus().name(),
                    document.getScanStatus().name(),
                    delivery.getEventType()
            );
            result = safePublish(message);
        } else {
            UUID clientId = delivery.getApiClientId();
            ApiClient client = clientId == null ? null : apiClientRepository.findById(clientId).orElse(null);
            if (client == null || !client.isUsableAt(Instant.now()) || !isHttpUrl(client.getWebhookUrl())) {
                result = DeliveryResult.failed(null, "API client is no longer active or has no valid webhook URL");
            } else {
                AttemptOutcome outcome = dispatchWebhookWithRetries(client, document, collectionCode, delivery.getEventType());
                result = outcome.result();
                attempts = outcome.attempts();
            }
        }

        delivery.applyRetryResult(result, attempts);
        deliveryRepository.save(delivery);
        auditService.record(
                actor,
                result.sent() ? "NOTIFICATION_RETRY_SENT" : "NOTIFICATION_RETRY_FAILED",
                document.getId(),
                delivery.getChannel() + " " + delivery.getEventType() + " retry " + (result.sent() ? "succeeded" : "failed")
        );
        return NotificationDeliveryResponse.from(delivery);
    }

    @Transactional
    public HealthDtos.BatchRetryResponse retryAllFailed(String actor) {
        List<NotificationDelivery> failed = deliveryRepository.findTop50ByStatusOrderByCreatedAtDesc(DeliveryStatus.FAILED);
        int succeeded = 0;
        int stillFailed = 0;
        for (NotificationDelivery delivery : failed) {
            try {
                NotificationDeliveryResponse updated = retryDelivery(delivery.getId(), actor);
                if (updated.status() == DeliveryStatus.SENT) {
                    succeeded++;
                } else {
                    stillFailed++;
                }
            } catch (RuntimeException ex) {
                stillFailed++;
            }
        }
        return new HealthDtos.BatchRetryResponse(failed.size(), succeeded, stillFailed);
    }

    @Transactional(readOnly = true)
    public List<NotificationDeliveryResponse> listAdminDeliveries() {
        return deliveryRepository.findTop100ByOrderByCreatedAtDesc().stream()
                .map(NotificationDeliveryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<NotificationDeliveryResponse> listDeveloperDeliveries(UUID developerId) {
        List<UUID> ids = apiClientRepository.findByDeveloperUserIdOrderByCreatedAtDesc(developerId).stream()
                .map(ApiClient::getId).toList();
        if (ids.isEmpty()) return List.of();
        return deliveryRepository.findTop100ByChannelAndApiClientIdInOrderByCreatedAtDesc(DeliveryChannel.WEBHOOK, ids)
                .stream().map(NotificationDeliveryResponse::from).toList();
    }

    private AttemptOutcome dispatchWebhookWithRetries(ApiClient client, Document document, String collectionCode, String eventType) {
        DeliveryResult lastResult = DeliveryResult.failed(null, "Webhook request failed or timed out");
        int attempts = 0;
        for (int attempt = 1; attempt <= webhookMaxAttempts; attempt++) {
            attempts = attempt;
            try {
                lastResult = webhookDispatcher.dispatch(client, document, collectionCode, eventType);
            } catch (Exception ex) {
                lastResult = DeliveryResult.failed(null, "Webhook request failed or timed out");
            }
            if (lastResult.sent()) {
                return new AttemptOutcome(lastResult, attempts);
            }
            if (attempt < webhookMaxAttempts && webhookRetryBackoffMs > 0) {
                try {
                    Thread.sleep(webhookRetryBackoffMs * attempt);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }
        return new AttemptOutcome(lastResult, attempts);
    }

    private DeliveryResult safePublish(NotificationMessage message) {
        try {
            return publisher.publish(message);
        } catch (Exception ex) {
            log.warn("ntfy delivery failed for document {}", message.documentId());
            return DeliveryResult.failed(null, "ntfy request failed or timed out");
        }
    }

    private void record(DeliveryChannel channel, UUID documentId, UUID clientId, String target,
            String event, DeliveryResult result, int attemptCount) {
        deliveryRepository.save(new NotificationDelivery(channel, documentId, clientId, target, event, result, attemptCount));
        if (!result.sent()) log.warn("{} delivery failed for document {} after {} attempt(s): {}",
                channel, documentId, attemptCount, result.errorMessage());
        auditService.record("system", result.sent() ? "NOTIFICATION_SENT" : "NOTIFICATION_FAILED", documentId,
                channel + " " + event + " " + (result.sent() ? "sent" : "failed")
                        + " (attempts=" + attemptCount + ")");
    }

    private boolean isHttpUrl(String value) {
        try {
            URI uri = URI.create(value);
            return ("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                    && uri.getHost() != null;
        } catch (RuntimeException ex) {
            return false;
        }
    }

    private String safeWebhookTarget(String value) {
        try {
            URI uri = URI.create(value);
            return uri.getScheme() + "://" + uri.getHost() + (uri.getPort() < 0 ? "" : ":" + uri.getPort()) + "/…";
        } catch (RuntimeException ex) {
            return "invalid webhook URL";
        }
    }

    private record AttemptOutcome(DeliveryResult result, int attempts) { }
}
