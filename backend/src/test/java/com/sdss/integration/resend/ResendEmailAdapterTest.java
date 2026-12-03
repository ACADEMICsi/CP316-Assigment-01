package com.sdss.integration.resend;

import com.sdss.notification.EmailSendResult;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class ResendEmailAdapterTest {

    @Test
    void returnsFailedResultGracefullyWhenApiKeyIsNotConfigured() {
        ResendEmailAdapter adapter = new ResendEmailAdapter(
                "https://api.resend.com",
                "",
                "SDSS <noreply@sdssmails.smerck.info>",
                5000
        );

        EmailSendResult result = adapter.send(
                "staff@example.com",
                "Invite",
                "<p>Hello</p>",
                "Hello"
        );

        assertThat(result.sent()).isFalse();
        assertThat(result.failureReason()).contains("not configured");
    }

    @Test
    void sendsValidJsonAndBearerHeaderToResendEndpoint() throws Exception {
        AtomicReference<String> receivedAuth = new AtomicReference<>();
        AtomicReference<String> receivedBody = new AtomicReference<>();

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/emails", exchange -> {
            receivedAuth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            receivedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] resp = "{\"id\":\"re_msg_12345\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();

        try {
            String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
            ResendEmailAdapter adapter = new ResendEmailAdapter(
                    baseUrl,
                    "re_test_key_value",
                    "SDSS <noreply@sdssmails.smerck.info>",
                    5000
            );

            EmailSendResult result = adapter.send(
                    "staff@example.com",
                    "You have been invited to SDSS",
                    "<p>Set password</p>",
                    "Set password"
            );

            assertThat(result.sent()).isTrue();
            assertThat(result.providerMessageId()).isEqualTo("re_msg_12345");
            assertThat(receivedAuth.get()).isEqualTo("Bearer re_test_key_value");
            assertThat(receivedBody.get())
                    .contains("\"from\":\"SDSS <noreply@sdssmails.smerck.info>\"")
                    .contains("\"to\":[\"staff@example.com\"]")
                    .contains("\"subject\":\"You have been invited to SDSS\"");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void returnsFailedResultWhenProviderReturnsErrorStatus() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/emails", exchange -> {
            byte[] resp = "{\"message\":\"Invalid domain\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(400, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();

        try {
            String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
            ResendEmailAdapter adapter = new ResendEmailAdapter(
                    baseUrl,
                    "re_test_key_value",
                    "SDSS <noreply@sdssmails.smerck.info>",
                    5000
            );

            EmailSendResult result = adapter.send("staff@example.com", "Invite", "<p>Hi</p>", "Hi");

            assertThat(result.sent()).isFalse();
            assertThat(result.failureReason()).isNotBlank();
        } finally {
            server.stop(0);
        }
    }
}
