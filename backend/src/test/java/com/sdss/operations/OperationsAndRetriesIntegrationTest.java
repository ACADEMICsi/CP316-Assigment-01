package com.sdss.operations;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.common.health.ComponentHealthProbe;
import com.sdss.common.health.HealthDtos;
import com.sdss.document.port.OcrExtractor;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.TextExtractor;
import com.sdss.document.port.VirusScanner;
import com.sdss.notification.DeliveryChannel;
import com.sdss.notification.DeliveryResult;
import com.sdss.notification.DeliveryStatus;
import com.sdss.notification.NotificationDelivery;
import com.sdss.notification.NotificationDeliveryRepository;
import com.sdss.notification.NotificationPublisher;
import com.sdss.notification.WebhookDispatcher;
import com.sdss.system.ApiClient;
import com.sdss.user.AuthRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OperationsAndRetriesIntegrationTest {

    private static final String ADMIN_EMAIL = "admin@sdss.test";
    private static final String ADMIN_PASSWORD = "initial admin passphrase for tests";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @Autowired
    private NotificationDeliveryRepository deliveryRepository;

    @MockitoBean
    private VirusScanner virusScanner;

    @MockitoBean
    private TextExtractor textExtractor;

    @MockitoBean
    private OcrExtractor ocrExtractor;

    @MockitoBean
    private NotificationPublisher notificationPublisher;

    @MockitoBean
    private WebhookDispatcher webhookDispatcher;

    @MockitoBean
    private ComponentHealthProbe componentHealthProbe;

    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        authRateLimiter.resetAll();
        adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
        Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
        Mockito.when(textExtractor.extract(any(), anyString())).thenReturn("Extracted sample contract text");
        Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        Mockito.when(webhookDispatcher.dispatch(any(), any(), anyString(), anyString())).thenReturn(DeliveryResult.sent(200));
        Mockito.when(componentHealthProbe.probeAll()).thenReturn(List.of(
                new HealthDtos.ComponentStatus("postgres", "PostgreSQL", "Database", "JDBC DataSource", "UP", 4, "PostgreSQL 17"),
                new HealthDtos.ComponentStatus("seaweedfs", "SeaweedFS S3", "Object Storage", "http://localhost:8333", "UP", 6, "HTTP 200"),
                new HealthDtos.ComponentStatus("clamav", "ClamAV", "Malware Scanner", "localhost:3310", "UP", 3, "PONG"),
                new HealthDtos.ComponentStatus("tika", "Apache Tika", "Text Extraction", "http://localhost:9998", "UP", 5, "Apache Tika 3.4.0"),
                new HealthDtos.ComponentStatus("tesseract", "Tesseract OCR", "Optical Character Recognition", "http://localhost:8884", "UP", 7, "HTTP 200"),
                new HealthDtos.ComponentStatus("ntfy", "ntfy Broker", "Notifications", "http://localhost:8090", "UP", 2, "Healthy")
        ));
    }

    @Test
    void auditLogsAndComponentHealthEnforceAdminOnlyAccess() throws Exception {
        String staffToken = createUserAndLogin("Ops Finance Staff", "FINANCE", "OFFICER");

        // Public health endpoint remains accessible without auth and stays minimal
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());

        // Staff is blocked from Admin operations endpoints
        mockMvc.perform(get("/api/v1/audit-logs").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/audit-logs/actions").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/health/components").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/documents/pending-extraction").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/documents/retry-pending-scans").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/documents/retry-pending-extractions").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/notifications/deliveries/retry-failed").header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        // Admin receives audit logs + actions + all 6 component statuses
        mockMvc.perform(get("/api/v1/audit-logs")
                        .param("action", "LOGIN_SUCCESS")
                        .param("limit", "20")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].action").value("LOGIN_SUCCESS"));

        mockMvc.perform(get("/api/v1/audit-logs/actions")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        mockMvc.perform(get("/api/v1/health/components")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overallStatus").value("UP"))
                .andExpect(jsonPath("$.components.length()").value(6))
                .andExpect(jsonPath("$.retryQueue.pendingScanCount").isNumber());
    }

    @Test
    void adminCanRetryFailedNotificationsPendingScansAndPendingExtractions() throws Exception {
        String mktToken = createUserAndLogin("Marketing Retry Owner", "MARKETING", "HEAD");

        // 1) Upload with ntfy down & Tika down -> ACCEPTED with extractionMethod=PENDING and FAILED ntfy delivery
        Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.failed(503, "ntfy offline"));
        Mockito.when(textExtractor.extract(any(), anyString())).thenThrow(new IllegalStateException("tika offline"));

        MockMultipartFile txtFile = new MockMultipartFile(
                "file",
                "retry-sample.txt",
                "text/plain",
                "Important invoice document for retry test".getBytes(StandardCharsets.UTF_8)
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/documents")
                        .file(txtFile)
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .param("title", "Retry Sample")
                        .header("Authorization", "Bearer " + mktToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.extractionMethod").value("PENDING"))
                .andReturn();
        UUID docId = UUID.fromString(objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("id").asText());

        // Single document response exposes FAILED notification status for the timeline
        mockMvc.perform(get("/api/v1/documents/{id}", docId)
                        .header("Authorization", "Bearer " + mktToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notificationStatus").value("FAILED"));

        // Pending extraction list includes our doc (and redacts extractedText for Admin without read grant)
        mockMvc.perform(get("/api/v1/documents/pending-extraction")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id=='" + docId + "')]").exists());

        // Restore Tika and Admin batch retries extractions (without needing a personal read grant)
        Mockito.doReturn("Recovered text from Tika").when(textExtractor).extract(any(), anyString());
        mockMvc.perform(post("/api/v1/documents/retry-pending-extractions")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/v1/documents/{id}", docId)
                        .header("Authorization", "Bearer " + mktToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractionMethod").value("TIKA"))
                .andExpect(jsonPath("$.extractedText").value("Recovered text from Tika"));

        // Restore ntfy and Admin retries the failed delivery individually
        NotificationDelivery failedNtfy = deliveryRepository
                .findTop1ByDocumentIdAndChannelOrderByCreatedAtDesc(docId, DeliveryChannel.NTFY)
                .orElseThrow();
        assertThat(failedNtfy.getStatus()).isEqualTo(DeliveryStatus.FAILED);

        Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        mockMvc.perform(post("/api/v1/notifications/deliveries/{id}/retry", failedNtfy.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SENT"))
                .andExpect(jsonPath("$.attemptCount").value(2));

        // Document detail now reflects SENT notification status
        mockMvc.perform(get("/api/v1/documents/{id}", docId)
                        .header("Authorization", "Bearer " + mktToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notificationStatus").value("SENT"));

        // Upload while ClamAV is unavailable -> PENDING_SCAN, then Admin recovers via batch rescan
        Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.unavailable("ClamAV down"));
        MockMultipartFile quarantinedFile = new MockMultipartFile(
                "file",
                "pending-scan.txt",
                "text/plain",
                "Quarantined sample waiting for rescan".getBytes(StandardCharsets.UTF_8)
        );
        MvcResult pendingRes = mockMvc.perform(multipart("/api/v1/documents")
                        .file(quarantinedFile)
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .header("Authorization", "Bearer " + mktToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_SCAN"))
                .andReturn();
        UUID pendingDocId = UUID.fromString(objectMapper.readTree(pendingRes.getResponse().getContentAsString()).get("id").asText());

        Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean on retry"));
        mockMvc.perform(post("/api/v1/documents/retry-pending-scans")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/v1/documents/{id}", pendingDocId)
                        .header("Authorization", "Bearer " + mktToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));
    }

    @Test
    void t13WebhookIsDispatchedOnlyToSubmittingSystemNotOtherSystemsWithCollectionAccess() throws Exception {
        String mktHeadToken = createUserAndLogin("Marketing Approver T13", "MARKETING", "HEAD");
        String apiKeyA = createActiveApiClient(
                mktHeadToken,
                "System-A-" + UUID.randomUUID().toString().substring(0, 6),
                "https://system-a.example.test/webhook"
        );
        createActiveApiClient(
                mktHeadToken,
                "System-B-" + UUID.randomUUID().toString().substring(0, 6),
                "https://system-b.example.test/webhook"
        );

        Mockito.clearInvocations(webhookDispatcher);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "contract-t13.txt",
                "text/plain",
                "Confidential contract text that must never leak to webhooks".getBytes(StandardCharsets.UTF_8)
        );

        mockMvc.perform(multipart("/api/v1/documents")
                        .file(file)
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .param("title", "T13 Contract")
                        .header("X-API-Key", apiKeyA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        ArgumentCaptor<ApiClient> clientCaptor = ArgumentCaptor.forClass(ApiClient.class);
        verify(webhookDispatcher, times(1))
                .dispatch(clientCaptor.capture(), any(), eq("CLIENT_CONTRACTS"), eq("DOCUMENT_ACCEPTED"));
        assertThat(clientCaptor.getValue().getWebhookUrl()).isEqualTo("https://system-a.example.test/webhook");
    }

    private String createActiveApiClient(String approverToken, String systemName, String webhookUrl) throws Exception {
        String regBody = objectMapper.writeValueAsString(Map.of(
                "systemName", systemName,
                "owningDepartmentCode", "MARKETING",
                "responsiblePersonName", "System Owner",
                "responsiblePersonEmail", "sys+" + UUID.randomUUID().toString().substring(0, 6) + "@buildco.test",
                "purpose", "Automated T13 test client",
                "webhookUrl", webhookUrl,
                "requestedGrants", List.of(
                        Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "SUBMIT"),
                        Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "READ")
                )
        ));
        MvcResult regRes = mockMvc.perform(post("/api/v1/system-registrations")
                        .header("Authorization", "Bearer " + approverToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();
        String regId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/system-registrations/{id}/approve", regId)
                        .header("Authorization", "Bearer " + approverToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        MvcResult activateRes = mockMvc.perform(post("/api/v1/system-registrations/{id}/activate", regId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":30,\"includeSandbox\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(activateRes.getResponse().getContentAsString()).get("apiKey").asText();
    }

    private String createUserAndLogin(String name, String departmentCode, String position) throws Exception {
        String email = name.toLowerCase().replaceAll("[^a-z0-9]", ".") + "+" + UUID.randomUUID().toString().substring(0, 6) + "@buildco.test";
        String createBody = objectMapper.writeValueAsString(Map.of(
                "name", name,
                "email", email,
                "departmentCode", departmentCode,
                "position", position
        ));
        MvcResult created = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(created.getResponse().getContentAsString());
        String actionUrl = json.get("actionUrl").asText();
        String token = actionUrl.substring(actionUrl.indexOf("token=") + 6);
        String pass = "concrete blueprint timber arch";

        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", token,
                                "password", pass,
                                "confirmPassword", pass
                        ))))
                .andExpect(status().isOk());

        return login(email, pass);
    }

    private String login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
