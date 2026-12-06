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
        try {
            var request = client.post().uri("/" + topic)
                    .header("Title", message.eventType().replace('_', ' '))
                    .header("Priority", "DOCUMENT_REJECTED".equals(message.eventType()) ? "high" : "default");
            if ("DOCUMENT_REJECTED".equals(message.eventType())) request.header("Tags", "warning");
            if (!token.isBlank()) request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
            HttpStatusCode status = request.body(message.body()).exchange((req, res) -> res.getStatusCode());
            return status.is2xxSuccessful() ? DeliveryResult.sent(status.value())
                    : DeliveryResult.failed(status.value(), "ntfy returned a non-success status");
        } catch (Exception ex) {
            return DeliveryResult.failed(null, "ntfy request failed or timed out");
        }
    }

    public String target() { return topic; }
}
