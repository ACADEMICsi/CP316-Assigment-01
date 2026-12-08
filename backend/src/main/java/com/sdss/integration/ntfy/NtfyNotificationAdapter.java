package com.sdss.integration.ntfy;

import com.sdss.notification.DeliveryResult;
import com.sdss.notification.NotificationMessage;
import com.sdss.notification.NotificationPublisher;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Component
public class NtfyNotificationAdapter implements NotificationPublisher {
    private final RestClient client;
    private final String topic;
    private final String token;

    public NtfyNotificationAdapter(
            @Value("${sdss.ntfy.base-url:http://localhost:8090}") String baseUrl,
            @Value("${sdss.ntfy.topic:sdss-notifications}") String topic,
            @Value("${sdss.ntfy.token:}") String token,
            @Value("${sdss.ntfy.timeout-ms:5000}") long timeoutMs) {
        this.topic = topic;
        this.token = token == null ? "" : token.trim();
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override
    public DeliveryResult publish(NotificationMessage message) {
        String title = message.eventType().replace('_', ' ');
        String priority = "DOCUMENT_REJECTED".equals(message.eventType()) ? "high" : "default";
        String tags = "DOCUMENT_REJECTED".equals(message.eventType()) ? "warning" : null;
        return publishToTopic(topic, title, message.body(), priority, tags);
    }

    @Override
    public DeliveryResult publishToTopic(String targetTopic, String title, String body, String priority, String tags) {
        String safeTopic = sanitizeTopic(targetTopic);
        try {
            var request = client.post().uri("/" + safeTopic)
                    .header("Title", sanitizeHeader(title))
                    .header("Priority", (priority == null || priority.isBlank()) ? "default" : sanitizeHeader(priority));
            if (tags != null && !tags.isBlank()) {
                request.header("Tags", sanitizeHeader(tags));
            }
            if (!token.isBlank()) {
                request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
            }
            HttpStatusCode status = request.body(body == null ? "" : body).exchange((req, res) -> res.getStatusCode());
            return status.is2xxSuccessful() ? DeliveryResult.sent(status.value())
                    : DeliveryResult.failed(status.value(), "ntfy returned a non-success status");
        } catch (Exception ex) {
            return DeliveryResult.failed(null, "ntfy request failed or timed out");
        }
    }

    private String sanitizeTopic(String value) {
        if (value == null || value.isBlank()) {
            return topic;
        }
        return value.trim().replaceAll("[^a-zA-Z0-9_-]", "-");
    }

    private String sanitizeHeader(String value) {
        if (value == null) {
            return "";
        }
        return value.replace('\r', ' ').replace('\n', ' ').trim();
    }

    public String target() { return topic; }
}
