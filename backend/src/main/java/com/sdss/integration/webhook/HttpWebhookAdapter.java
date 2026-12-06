package com.sdss.integration.webhook;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.document.Document;
import com.sdss.notification.DeliveryResult;
import com.sdss.notification.WebhookDispatcher;
import com.sdss.notification.WebhookSecretCipher;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class HttpWebhookAdapter implements WebhookDispatcher {
    private final RestClient client;
    private final ObjectMapper objectMapper;
    private final WebhookSecretCipher secretCrypto;

    public HttpWebhookAdapter(ObjectMapper objectMapper, WebhookSecretCipher secretCrypto,
            @Value("${sdss.webhook.timeout-ms:${sdss.ntfy.timeout-ms:5000}}") long timeoutMs) {
        this.objectMapper = objectMapper;
        this.secretCrypto = secretCrypto;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public DeliveryResult dispatch(ApiClient apiClient, Document document, String collectionCode, String eventType) {
        if (apiClient.getStatus() != ApiClientStatus.ACTIVE || !isHttpUrl(apiClient.getWebhookUrl())
                || apiClient.getWebhookSecretEncrypted() == null) {
            return DeliveryResult.failed(null, "Submitting client has no active, configured webhook");
        }
        long timestamp = Instant.now().getEpochSecond();
        String event = eventType.toLowerCase().replace("document_", "document.");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("event", event);
        payload.put("documentId", document.getId());
        payload.put("referenceCode", document.getReferenceCode());
        payload.put("collectionCode", collectionCode);
        payload.put("externalReference", document.getExternalReference());
        payload.put("status", document.getStatus());
        payload.put("scanStatus", document.getScanStatus());
        payload.put("timestamp", timestamp);
        try {
            String body = objectMapper.writeValueAsString(payload);
            String signature = sign(secretCrypto.decrypt(apiClient.getWebhookSecretEncrypted()), timestamp + "." + body);
            HttpStatusCode status = client.post().uri(URI.create(apiClient.getWebhookUrl()))
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-SDSS-Event", event)
                    .header("X-SDSS-Timestamp", Long.toString(timestamp))
                    .header("X-SDSS-Signature", "sha256=" + signature)
                    .body(body)
                    .exchange((req, res) -> res.getStatusCode());
            return status.is2xxSuccessful() ? DeliveryResult.sent(status.value())
                    : DeliveryResult.failed(status.value(), "Webhook returned a non-success status");
        } catch (Exception ex) {
            return DeliveryResult.failed(null, "Webhook request failed or timed out");
        }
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

    private String sign(String secret, String value) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
    }
}
