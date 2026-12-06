package com.sdss.notification;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.document.Document;
import com.sdss.document.DocumentStatus;
import com.sdss.document.ScanStatus;
import com.sdss.integration.webhook.HttpWebhookAdapter;
import com.sdss.integration.webhook.WebhookSecretCrypto;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientStatus;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class NotificationAndWebhookTest {
    private static final String SECRET = "whsec_test-secret";

    @Test
    void webhookSendsOnlySafePayloadAndVerifiableHmac() throws Exception {
        AtomicReference<String> body = new AtomicReference<>();
        AtomicReference<String> signature = new AtomicReference<>();
        AtomicReference<String> eventHeader = new AtomicReference<>();
        AtomicReference<String> timestampHeader = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/hook", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            signature.set(exchange.getRequestHeaders().getFirst("X-SDSS-Signature"));
            eventHeader.set(exchange.getRequestHeaders().getFirst("X-SDSS-Event"));
            timestampHeader.set(exchange.getRequestHeaders().getFirst("X-SDSS-Timestamp"));
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
        });
        server.start();
        try {
            WebhookSecretCrypto crypto = new WebhookSecretCrypto("test-encryption-key", new MockEnvironment());
            ApiClient client = apiClient("http://127.0.0.1:" + server.getAddress().getPort() + "/hook");
            client.setWebhookSecretEncrypted(crypto.encrypt(SECRET));
            Document document = document();
            HttpWebhookAdapter adapter = new HttpWebhookAdapter(new ObjectMapper(), crypto, 5000);

            DeliveryResult result = adapter.dispatch(client, document, "CLIENT_CONTRACTS", "DOCUMENT_ACCEPTED");

            assertTrue(result.sent());
            var json = new ObjectMapper().readTree(body.get());
            long timestamp = timestampFrom(body.get());
            assertEquals("document.accepted", eventHeader.get());
            assertEquals(Long.toString(timestamp), timestampHeader.get());
            assertEquals("document.accepted", json.get("event").asText());
            assertEquals("REF-123", json.get("referenceCode").asText());
            assertFalse(json.has("extractedText"));
            assertFalse(json.has("content"));
            assertEquals("sha256=" + hmac(SECRET, timestamp + "." + body.get()), signature.get());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void dispatchesOnlyToTheSubmittingClientAndKeepsNtfySummarySafe() {
        UUID clientId = UUID.randomUUID();
        ApiClient submittingClient = apiClient("https://example.test/hook");
        com.sdss.system.ApiClientRepository clients = mock(com.sdss.system.ApiClientRepository.class);
        NotificationDeliveryRepository deliveries = mock(NotificationDeliveryRepository.class);
        NotificationPublisher publisher = mock(NotificationPublisher.class);
        WebhookDispatcher dispatcher = mock(WebhookDispatcher.class);
        com.sdss.audit.AuditService audit = mock(com.sdss.audit.AuditService.class);
        when(clients.findById(clientId)).thenReturn(Optional.of(submittingClient));
        when(publisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        when(dispatcher.dispatch(any(), any(), any(), any())).thenReturn(DeliveryResult.sent(204));
        NotificationService service = new NotificationService(publisher, dispatcher, clients, deliveries, audit,
                "sdss-notifications");
        Document document = document();
        document.setApiClientId(clientId);

        service.publishLifecycle(document, "CLIENT_CONTRACTS", "DOCUMENT_ACCEPTED");

        verify(dispatcher, times(1)).dispatch(eq(submittingClient), eq(document), eq("CLIENT_CONTRACTS"), eq("DOCUMENT_ACCEPTED"));
        verify(clients).findById(clientId);
        verify(deliveries, times(2)).save(any());
        var message = org.mockito.ArgumentCaptor.forClass(NotificationMessage.class);
        verify(publisher).publish(message.capture());
        assertFalse(message.getValue().body().contains("private text"));
        assertEquals("REF-123", message.getValue().referenceCode());
    }

    @Test
    void deliveryFailuresAreRecordedWithoutThrowing() {
        UUID clientId = UUID.randomUUID();
        ApiClient submittingClient = apiClient("https://example.test/hook");
        com.sdss.system.ApiClientRepository clients = mock(com.sdss.system.ApiClientRepository.class);
        NotificationDeliveryRepository deliveries = mock(NotificationDeliveryRepository.class);
        NotificationPublisher publisher = mock(NotificationPublisher.class);
        WebhookDispatcher dispatcher = mock(WebhookDispatcher.class);
        com.sdss.audit.AuditService audit = mock(com.sdss.audit.AuditService.class);
        when(clients.findById(clientId)).thenReturn(Optional.of(submittingClient));
        when(publisher.publish(any())).thenThrow(new IllegalStateException("offline"));
        when(dispatcher.dispatch(any(), any(), any(), any())).thenReturn(DeliveryResult.failed(503, "unavailable"));
        NotificationService service = new NotificationService(publisher, dispatcher, clients, deliveries, audit,
                "sdss-notifications");
        Document document = document();
        document.setApiClientId(clientId);

        assertDoesNotThrow(() -> service.publishLifecycle(document, "CLIENT_CONTRACTS", "DOCUMENT_PENDING_SCAN"));

        var saved = org.mockito.ArgumentCaptor.forClass(NotificationDelivery.class);
        verify(deliveries, times(2)).save(saved.capture());
        assertTrue(saved.getAllValues().stream().allMatch(d -> d.getStatus() == DeliveryStatus.FAILED));
        NotificationDelivery webhookDelivery = saved.getAllValues().stream()
                .filter(d -> d.getChannel() == DeliveryChannel.WEBHOOK)
                .findFirst()
                .orElseThrow();
        assertEquals(3, webhookDelivery.getAttemptCount());
        verify(dispatcher, times(3)).dispatch(eq(submittingClient), eq(document), eq("CLIENT_CONTRACTS"), eq("DOCUMENT_PENDING_SCAN"));
        verify(audit, times(2)).record(eq("system"), eq("NOTIFICATION_FAILED"), eq(document.getId()), any());
    }

    @Test
    void webhookRetriesUpToThreeTimesAndSucceedsOnThirdAttempt() {
        UUID clientId = UUID.randomUUID();
        ApiClient submittingClient = apiClient("https://example.test/hook");
        com.sdss.system.ApiClientRepository clients = mock(com.sdss.system.ApiClientRepository.class);
        NotificationDeliveryRepository deliveries = mock(NotificationDeliveryRepository.class);
        NotificationPublisher publisher = mock(NotificationPublisher.class);
        WebhookDispatcher dispatcher = mock(WebhookDispatcher.class);
        com.sdss.audit.AuditService audit = mock(com.sdss.audit.AuditService.class);
        when(clients.findById(clientId)).thenReturn(Optional.of(submittingClient));
        when(publisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        when(dispatcher.dispatch(any(), any(), any(), any()))
                .thenReturn(DeliveryResult.failed(502, "bad gateway"))
                .thenReturn(DeliveryResult.failed(503, "unavailable"))
                .thenReturn(DeliveryResult.sent(200));
        NotificationService service = new NotificationService(publisher, dispatcher, clients, deliveries, audit,
                "sdss-notifications");
        Document document = document();
        document.setApiClientId(clientId);

        service.publishLifecycle(document, "CLIENT_CONTRACTS", "DOCUMENT_ACCEPTED");

        var saved = org.mockito.ArgumentCaptor.forClass(NotificationDelivery.class);
        verify(deliveries, times(2)).save(saved.capture());
        NotificationDelivery webhookDelivery = saved.getAllValues().stream()
                .filter(d -> d.getChannel() == DeliveryChannel.WEBHOOK)
                .findFirst()
                .orElseThrow();
        assertEquals(DeliveryStatus.SENT, webhookDelivery.getStatus());
        assertEquals(3, webhookDelivery.getAttemptCount());
        verify(dispatcher, times(3)).dispatch(eq(submittingClient), eq(document), eq("CLIENT_CONTRACTS"), eq("DOCUMENT_ACCEPTED"));
    }

    private static long timestampFrom(String body) throws Exception {
        return new ObjectMapper().readTree(body).get("timestamp").asLong();
    }

    private static String hmac(String secret, String value) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
    }

    private static ApiClient apiClient(String webhookUrl) {
        ApiClient client = new ApiClient(UUID.randomUUID(), UUID.randomUUID(), "Test client", UUID.randomUUID(),
                "Developer", "dev@example.test", "test", webhookUrl, "prefix", "hash", ApiClientStatus.ACTIVE,
                Instant.now().plusSeconds(600), UUID.randomUUID(), Instant.now());
        return client;
    }

    private static Document document() {
        Document document = new Document();
        document.setId(UUID.randomUUID());
        document.setApiClientId(UUID.randomUUID());
        document.setReferenceCode("REF-123");
        document.setExternalReference("INV-123");
        document.setStatus(DocumentStatus.ACCEPTED);
        document.setScanStatus(ScanStatus.CLEAN);
        document.setExtractedText("private text must not be sent");
        return document;
    }
}
