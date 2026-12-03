package com.sdss.integration.resend;

import com.sdss.notification.EmailSendResult;
import com.sdss.notification.EmailSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
public class ResendEmailAdapter implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(ResendEmailAdapter.class);

    private final RestClient restClient;
    private final String apiKey;
    private final String fromEmail;

    public ResendEmailAdapter(
            @Value("${sdss.resend.base-url:https://api.resend.com}") String baseUrl,
            @Value("${sdss.resend.api-key:}") String apiKey,
            @Value("${sdss.resend.from-email:}") String fromEmail,
            @Value("${sdss.resend.timeout-ms:8000}") long timeoutMs
    ) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.fromEmail = fromEmail == null ? "" : fromEmail.trim();

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    @Override
    public EmailSendResult send(String toEmail, String subject, String htmlBody, String textBody) {
        if (apiKey.isBlank() || fromEmail.isBlank()) {
            return EmailSendResult.failed("Email delivery is not configured (set RESEND_API_KEY and RESEND_FROM_EMAIL)");
        }

        Map<String, Object> payload = Map.of(
                "from", fromEmail,
                "to", List.of(toEmail),
                "subject", subject,
                "html", htmlBody,
                "text", textBody
        );

        try {
            ResendResponse response = restClient.post()
                    .uri("/emails")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(ResendResponse.class);

            String id = response != null ? response.id() : null;
            log.info("Delivered email via Resend to {} (id={})", toEmail, id);
            return EmailSendResult.delivered(id);
        } catch (Exception ex) {
            log.warn("Failed to deliver email via Resend to {}: {}", toEmail, ex.getMessage());
            return EmailSendResult.failed("Email provider rejected or timed out the request");
        }
    }

    private record ResendResponse(String id) {
    }
}
