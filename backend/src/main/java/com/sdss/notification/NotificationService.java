package com.sdss.notification;

import com.sdss.audit.AuditService;
import com.sdss.document.Document;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Value;

import java.util.List;
import java.net.URI;
import java.util.UUID;

@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final NotificationPublisher publisher;
    private final WebhookDispatcher webhookDispatcher;
    private final ApiClientRepository apiClientRepository;
    private final NotificationDeliveryRepository deliveryRepository;
    private final AuditService auditService;
    private final String topic;

    public NotificationService(NotificationPublisher publisher, WebhookDispatcher webhookDispatcher,
            ApiClientRepository apiClientRepository, NotificationDeliveryRepository deliveryRepository,
            AuditService auditService, @Value("${sdss.ntfy.topic:sdss-notifications}") String topic) {
        this.publisher = publisher;
        this.webhookDispatcher = webhookDispatcher;
        this.apiClientRepository = apiClientRepository;
        this.deliveryRepository = deliveryRepository;
        this.auditService = auditService;
        this.topic = topic;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void publishLifecycle(Document document, String collectionCode, String eventType) {
        NotificationMessage message = new NotificationMessage(document.getId(), document.getReferenceCode(),
                collectionCode, document.getStatus().name(), document.getScanStatus().name(), eventType);
        DeliveryResult ntfyResult = safePublish(message);
        record(DeliveryChannel.NTFY, document.getId(), null, topic, eventType, ntfyResult);

        UUID clientId = document.getApiClientId();
        if (clientId == null) return;
        ApiClient client = apiClientRepository.findById(clientId).orElse(null);
        if (client == null || !client.isUsableAt(java.time.Instant.now()) || !isHttpUrl(client.getWebhookUrl())) return;
        DeliveryResult webhookResult;
        try {
            webhookResult = webhookDispatcher.dispatch(client, document, collectionCode, eventType);
        } catch (Exception ex) {
            webhookResult = DeliveryResult.failed(null, "Webhook request failed or timed out");
        }
        record(DeliveryChannel.WEBHOOK, document.getId(), client.getId(), safeWebhookTarget(client.getWebhookUrl()), eventType, webhookResult);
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

    private DeliveryResult safePublish(NotificationMessage message) {
        try {
            return publisher.publish(message);
        } catch (Exception ex) {
            log.warn("ntfy delivery failed for document {}", message.documentId());
            return DeliveryResult.failed(null, "ntfy request failed or timed out");
        }
    }

    private void record(DeliveryChannel channel, UUID documentId, UUID clientId, String target,
            String event, DeliveryResult result) {
        deliveryRepository.save(new NotificationDelivery(channel, documentId, clientId, target, event, result));
        if (!result.sent()) log.warn("{} delivery failed for document {}: {}", channel, documentId, result.errorMessage());
        auditService.record("system", result.sent() ? "NOTIFICATION_SENT" : "NOTIFICATION_FAILED", documentId,
                channel + " " + event + " " + (result.sent() ? "sent" : "failed"));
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
}
