package com.sdss.access;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.audit.AuditLog;
import com.sdss.audit.AuditLogRepository;
import com.sdss.document.port.OcrExtractor;
import com.sdss.notification.DeliveryResult;
import com.sdss.notification.NotificationPublisher;
import com.sdss.notification.WebhookDispatcher;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.TextExtractor;
import com.sdss.document.port.VirusScanner;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientRepository;
import com.sdss.user.AuthRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccessAndSystemsIntegrationTest {

    private static final String ADMIN_EMAIL = "admin@sdss.test";
    private static final String ADMIN_PASSWORD = "initial admin passphrase for tests";
    private static final UUID CLIENT_CONTRACTS_ID = UUID.fromString("22222222-2222-2222-2222-222222222201");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private ApiClientRepository apiClientRepository;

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

    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        authRateLimiter.resetAll();
        adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
        Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
        Mockito.when(textExtractor.extract(any(), anyString())).thenReturn("Signed construction contract DEAL-2026-041 Acme Tower");
        Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        Mockito.when(webhookDispatcher.dispatch(any(), any(), anyString(), anyString())).thenReturn(DeliveryResult.sent(200));
    }

    @Test
    void seededMatrixEnforcesRevision3Section3AndAdminDenyByDefault() throws Exception {
        TestUser mktHead = createUser("Marketing Head", "MARKETING", "HEAD");
        TestUser procOfficer = createUser("Procurement Officer", "SALES_PROCUREMENT", "OFFICER");
        TestUser finOfficer = createUser("Finance Officer", "FINANCE", "OFFICER");
        TestUser hrOfficer = createUser("HR Officer", "HR", "OFFICER");
        TestUser execOfficer = createUser("Executive Officer", "EXECUTIVES", "OFFICER");

        // Admin has zero grants by default -> cannot upload or read Client Contracts
        mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("admin-attempt.txt", "blocked"))
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // Marketing Head uploads to CLIENT_CONTRACTS (M)
        MvcResult upload = mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("acme-contract.txt", "Contract DEAL-900"))
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .param("externalReference", "DEAL-900")
                        .header("Authorization", "Bearer " + mktHead.token()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.collectionCode").value("CLIENT_CONTRACTS"))
                .andExpect(jsonPath("$.externalReference").value("DEAL-900"))
                .andExpect(jsonPath("$.checksum").isNotEmpty())
                .andReturn();
        String contractId = objectMapper.readTree(upload.getResponse().getContentAsString()).get("id").asText();

        // Finance Officer (R) and Executive (R) can read it
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + execOfficer.token()))
                .andExpect(status().isOk());

        // T10: HR searches client contracts -> No results, and direct lookup returns 404
        mockMvc.perform(get("/api/v1/documents")
                        .param("q", "DEAL-900")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isNotFound());

        // Procurement has no grant on Client Contracts -> 404, but CAN submit to Tenders (S)
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isNotFound());

        MvcResult tenderUpload = mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("bid-1.txt", "Tender proposal"))
                        .param("collectionCode", "TENDERS")
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isCreated())
                .andReturn();
        String tenderId = objectMapper.readTree(tenderUpload.getResponse().getContentAsString()).get("id").asText();

        // Procurement Officer sees own tender upload (S = submit & see own)
        mockMvc.perform(get("/api/v1/documents/" + tenderId)
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isOk());

        // Another Procurement Officer with only SUBMIT on Tenders does NOT see colleague's tender -> 404
        TestUser procOfficer2 = createUser("Procurement Officer 2", "SALES_PROCUREMENT", "OFFICER");
        mockMvc.perform(get("/api/v1/documents/" + tenderId)
                        .header("Authorization", "Bearer " + procOfficer2.token()))
                .andExpect(status().isNotFound());

        // Admin cannot read contract until granted; self-grant writes ADMIN_SELF_GRANT audit record
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        UUID adminId = getMeId(adminToken);
        mockMvc.perform(post("/api/v1/grants")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "principalType", "USER",
                                "principalId", adminId.toString(),
                                "collectionId", CLIENT_CONTRACTS_ID.toString(),
                                "permission", "READ",
                                "reason", "Incident audit verification"
                        ))))
                .andExpect(status().isCreated());

        List<AuditLog> logs = auditLogRepository.findAll();
        assertThat(logs).anyMatch(l -> "ADMIN_SELF_GRANT".equals(l.getAction()));

        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void departmentChangeUpdatesAccessImmediately() throws Exception {
        TestUser mktHead = createUser("Mkt Head Move", "MARKETING", "HEAD");
        TestUser mover = createUser("Moving Staff", "FINANCE", "OFFICER");

        MvcResult upload = mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("contract-move.txt", "Contract for department move test"))
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .header("Authorization", "Bearer " + mktHead.token()))
                .andExpect(status().isCreated())
                .andReturn();
        String contractId = objectMapper.readTree(upload.getResponse().getContentAsString()).get("id").asText();

        // While in FINANCE, user can read CLIENT_CONTRACTS
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + mover.token()))
                .andExpect(status().isOk());

        // Move user to HR -> loses CLIENT_CONTRACTS access immediately
        mockMvc.perform(patch("/api/v1/users/" + mover.id())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "departmentCode", "HR"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("Authorization", "Bearer " + mover.token()))
                .andExpect(status().isNotFound());
    }

    @Test
    void systemOnboardingApiKeysTextEndpointT5T11T12WorkEndToEnd() throws Exception {
        TestUser mktHead = createUser("Mkt Head Sys", "MARKETING", "HEAD");
        TestUser finOfficer = createUser("Fin Officer Sys", "FINANCE", "OFFICER");
        TestUser hrOfficer = createUser("HR Officer Sys", "HR", "OFFICER");

        // 1. Register Marketing CRM requesting CLIENT_CONTRACTS (SUBMIT, READ)
        String mktRegId = registerSystem(
                mktHead.token(),
                "Marketing CRM " + UUID.randomUUID().toString().substring(0, 6),
                "MARKETING",
                List.of(
                        Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "SUBMIT"),
                        Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "READ")
                )
        );

        // Non-owner (HR Officer and System Admin) cannot approve CLIENT_CONTRACTS -> 403
        mockMvc.perform(post("/api/v1/system-registrations/" + mktRegId + "/approve")
                        .header("Authorization", "Bearer " + hrOfficer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/system-registrations/" + mktRegId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        // Marketing Head (MANAGE on CLIENT_CONTRACTS) approves
        mockMvc.perform(post("/api/v1/system-registrations/" + mktRegId + "/approve")
                        .header("Authorization", "Bearer " + mktHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Admin activates Marketing CRM and receives one-time API key + Sandbox access
        IssuedClient mktClient = activateSystem(mktRegId);
        assertThat(mktClient.apiKey()).startsWith("sdss_live_");

        // Developer tests against Sandbox collection first
        mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("sandbox-test.txt", "Sandbox smoke file"))
                        .param("collectionCode", "SANDBOX")
                        .header("X-API-Key", mktClient.apiKey()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.collectionCode").value("SANDBOX"));

        // UC-A: Marketing CRM uploads signed client contract with deal number
        MvcResult contractRes = mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("signed-deal.txt", "Signed contract body"))
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .param("title", "Acme Tower Signed Contract")
                        .param("documentType", "CONTRACT")
                        .param("externalReference", "DEAL-2026-041")
                        .header("X-API-Key", mktClient.apiKey()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.externalReference").value("DEAL-2026-041"))
                .andReturn();
        String contractId = objectMapper.readTree(contractRes.getResponse().getContentAsString()).get("id").asText();

        // 2. Register, approve, and activate Finance Verifier requesting CLIENT_CONTRACTS (READ)
        TestUser finHead = createUser("Fin Head Sys", "FINANCE", "HEAD");
        String finRegId = registerSystem(
                finHead.token(),
                "Finance Verifier " + UUID.randomUUID().toString().substring(0, 6),
                "FINANCE",
                List.of(Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "READ"))
        );
        mockMvc.perform(post("/api/v1/system-registrations/" + finRegId + "/approve")
                        .header("Authorization", "Bearer " + mktHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());
        IssuedClient finClient = activateSystem(finRegId);

        // T11 & UC-D: Finance system searches by deal number, reads extracted text via /text, downloads file, and is audited
        mockMvc.perform(get("/api/v1/documents")
                        .param("externalReference", "DEAL-2026-041")
                        .header("X-API-Key", finClient.apiKey()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(contractId));

        mockMvc.perform(get("/api/v1/documents/" + contractId + "/text")
                        .header("X-API-Key", finClient.apiKey()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.documentId").value(contractId))
                .andExpect(jsonPath("$.externalReference").value("DEAL-2026-041"))
                .andExpect(jsonPath("$.extractedText").value("Signed construction contract DEAL-2026-041 Acme Tower"));

        mockMvc.perform(get("/api/v1/documents/" + contractId + "/file")
                        .header("X-API-Key", finClient.apiKey()))
                .andExpect(status().isOk())
                .andExpect(content().string("Signed contract body"));

        assertThat(auditLogRepository.findAll())
                .anyMatch(l -> l.getActor().startsWith("client:Finance Verifier")
                        && "DOCUMENT_TEXT_ACCESSED".equals(l.getAction()));

        // T12: Finance system acts on behalf of HR officer (who has NO access to CLIENT_CONTRACTS) -> 404!
        mockMvc.perform(get("/api/v1/documents/" + contractId)
                        .header("X-API-Key", finClient.apiKey())
                        .header("X-On-Behalf-Of", hrOfficer.email()))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/documents/" + contractId + "/text")
                        .header("X-API-Key", finClient.apiKey())
                        .header("X-On-Behalf-Of", hrOfficer.email()))
                .andExpect(status().isNotFound());

        // Finance system acts on behalf of Finance Officer (overlap = READ) -> 200 and BOTH recorded in audit log!
        mockMvc.perform(get("/api/v1/documents/" + contractId + "/text")
                        .header("X-API-Key", finClient.apiKey())
                        .header("X-On-Behalf-Of", finOfficer.email()))
                .andExpect(status().isOk());

        assertThat(auditLogRepository.findAll())
                .anyMatch(l -> l.getActor().contains("client:Finance Verifier")
                        && l.getActor().contains("on-behalf-of:" + finOfficer.email()));

        // T5: Wrong API key -> 401
        mockMvc.perform(get("/api/v1/grants/me")
                        .header("X-API-Key", "sdss_live_wrong_key_12345"))
                .andExpect(status().isUnauthorized());

        // Key rotation invalidates old key immediately, new key works
        MvcResult rotateRes = mockMvc.perform(post("/api/v1/api-clients/" + finClient.id() + "/rotate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":30}"))
                .andExpect(status().isOk())
                .andReturn();
        String rotatedKey = objectMapper.readTree(rotateRes.getResponse().getContentAsString()).get("apiKey").asText();

        mockMvc.perform(get("/api/v1/grants/me")
                        .header("X-API-Key", finClient.apiKey()))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/grants/me")
                        .header("X-API-Key", rotatedKey))
                .andExpect(status().isOk());

        // T5: Expired API key -> 401
        ApiClient persisted = apiClientRepository.findById(finClient.id()).orElseThrow();
        persisted.setExpiresAt(Instant.now().minus(1, ChronoUnit.HOURS));
        apiClientRepository.save(persisted);

        mockMvc.perform(get("/api/v1/grants/me")
                        .header("X-API-Key", rotatedKey))
                .andExpect(status().isUnauthorized());

        // T5: Revoked API key -> 401
        mockMvc.perform(post("/api/v1/api-clients/" + mktClient.id() + "/revoke")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVOKED"));

        mockMvc.perform(get("/api/v1/grants/me")
                        .header("X-API-Key", mktClient.apiKey()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void t9SubjectEmployeeCanReadOwnHrFileWhileOtherEmployeeGets404() throws Exception {
        TestUser hrHead = createUser("HR Head", "HR", "HEAD");
        TestUser employeeA = createUser("Employee A", "CONSTRUCTION", "OFFICER");
        TestUser employeeB = createUser("Employee B", "CONSTRUCTION", "OFFICER");

        // UC-E: HR Head (MANAGE on EMPLOYEE_FILES) uploads letter naming Employee A
        MvcResult upload = mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("offer-letter.txt", "Offer letter for Employee A"))
                        .param("collectionCode", "EMPLOYEE_FILES")
                        .param("subjectUserEmail", employeeA.email())
                        .header("Authorization", "Bearer " + hrHead.token()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subjectUserId").value(employeeA.id().toString()))
                .andReturn();
        String letterId = objectMapper.readTree(upload.getResponse().getContentAsString()).get("id").asText();

        // Employee A can view and read extracted text of their own HR file
        mockMvc.perform(get("/api/v1/documents/" + letterId)
                        .header("Authorization", "Bearer " + employeeA.token()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/documents/" + letterId + "/text")
                        .header("Authorization", "Bearer " + employeeA.token()))
                .andExpect(status().isOk());

        // T9: Employee B tries to open Employee A's file -> 404
        mockMvc.perform(get("/api/v1/documents/" + letterId)
                        .header("Authorization", "Bearer " + employeeB.token()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/documents/" + letterId + "/text")
                        .header("Authorization", "Bearer " + employeeB.token()))
                .andExpect(status().isNotFound());

        // ACCESS.md Rule 10: Regular non-MANAGE staff cannot assign subjectUserEmail -> 403
        mockMvc.perform(multipart("/api/v1/documents")
                        .file(sampleTxt("site-note.txt", "Site note"))
                        .param("collectionCode", "PROJECT_SITE_DOCS")
                        .param("subjectUserEmail", employeeB.email())
                        .header("Authorization", "Bearer " + employeeA.token()))
                .andExpect(status().isForbidden());
    }

    @Test
    void regularFinanceOfficerIsBlockedFromGroupsGrantsAndSystemAdminEndpoints() throws Exception {
        TestUser finOfficer = createUser("Finance Officer Strict", "FINANCE", "OFFICER");

        mockMvc.perform(get("/api/v1/groups")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/grants")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/system-registrations")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/system-registrations")
                        .header("Authorization", "Bearer " + finOfficer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "systemName", "Unauthorized System",
                                "owningDepartmentCode", "FINANCE",
                                "responsiblePersonName", "Officer",
                                "responsiblePersonEmail", finOfficer.email(),
                                "purpose", "Should be rejected",
                                "requestedGrants", List.of()
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/api-clients")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/developers")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isForbidden());

        // Officer can still inspect ONLY their own effective permissions
        mockMvc.perform(get("/api/v1/grants/me")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isOk());
    }

    @Test
    void publicDeveloperApplicationPortalMultiSystemAndDeletionFlow() throws Exception {
        TestUser mktHead = createUser("Mkt Head DevFlow", "MARKETING", "HEAD");
        String devEmail = "dev+" + UUID.randomUUID().toString().substring(0, 6) + "@partner.io";

        // 1. Public options work without authentication
        mockMvc.perform(get("/api/v1/developers/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.departments").isArray())
                .andExpect(jsonPath("$.collections").isArray());

        // 2. Public developer application creates PENDING developer + initial system registration
        MvcResult applyRes = mockMvc.perform(post("/api/v1/developers/apply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "developerName", "Sam Partner",
                                "email", devEmail,
                                "organizationName", "BuildSync Labs",
                                "systemName", "BuildSync Intake " + UUID.randomUUID().toString().substring(0, 5),
                                "owningDepartmentCode", "MARKETING",
                                "purpose", "Submit signed client contracts for scanning and text indexing",
                                "requestedGrants", List.of(
                                        Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "SUBMIT"),
                                        Map.of("collectionCode", "CLIENT_CONTRACTS", "permission", "READ")
                                )
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_APPROVAL"))
                .andReturn();
        String reg1Id = objectMapper.readTree(applyRes.getResponse().getContentAsString()).get("registrationId").asText();

        // 3. Marketing Head approves; Admin activates and receives API key + Developer Portal setup link
        mockMvc.perform(post("/api/v1/system-registrations/" + reg1Id + "/approve")
                        .header("Authorization", "Bearer " + mktHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        MvcResult act1Res = mockMvc.perform(post("/api/v1/system-registrations/" + reg1Id + "/activate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":90,\"includeSandbox\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.apiKey").isNotEmpty())
                .andExpect(jsonPath("$.developerSetupUrl").isNotEmpty())
                .andReturn();
        JsonNode act1Json = objectMapper.readTree(act1Res.getResponse().getContentAsString());
        String key1 = act1Json.get("apiKey").asText();
        String client1Id = act1Json.get("client").get("id").asText();
        String devId = act1Json.get("client").get("developerUserId").asText();
        String setupUrl = act1Json.get("developerSetupUrl").asText();
        String setupToken = setupUrl.substring(setupUrl.indexOf("token=") + 6);

        // 4. Developer sets password and logs into Developer Portal
        String devPass = "developer portal secure passphrase";
        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", setupToken,
                                "password", devPass,
                                "confirmPassword", devPass
                        ))))
                .andExpect(status().isOk());

        String devToken = login(devEmail, devPass);

        // Developer is isolated from internal staff/admin endpoints
        mockMvc.perform(get("/api/v1/groups")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/api-clients")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isForbidden());

        // 5. Developer views own systems & rotates their own API key
        mockMvc.perform(get("/api/v1/developer/clients")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        MvcResult devRotate = mockMvc.perform(post("/api/v1/developer/clients/" + client1Id + "/rotate")
                        .header("Authorization", "Bearer " + devToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":60}"))
                .andExpect(status().isOk())
                .andReturn();
        String rotatedKey1 = objectMapper.readTree(devRotate.getResponse().getContentAsString()).get("apiKey").asText();

        // Old key returns 401; rotated key works
        mockMvc.perform(get("/api/v1/grants/me").header("X-API-Key", key1))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/grants/me").header("X-API-Key", rotatedKey1))
                .andExpect(status().isOk());

        // 6. Developer applies for a second system from the Developer Portal (multi-system support)
        MvcResult reg2Res = mockMvc.perform(post("/api/v1/developer/registrations")
                        .header("Authorization", "Bearer " + devToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "systemName", "BuildSync Sandbox Tool " + UUID.randomUUID().toString().substring(0, 5),
                                "owningDepartmentCode", "CONSTRUCTION",
                                "purpose", "Second system for sandbox testing",
                                "requestedGrants", List.of()
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String reg2Id = objectMapper.readTree(reg2Res.getResponse().getContentAsString()).get("id").asText();

        MvcResult act2Res = mockMvc.perform(post("/api/v1/system-registrations/" + reg2Id + "/activate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":90,\"includeSandbox\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        String key2 = objectMapper.readTree(act2Res.getResponse().getContentAsString()).get("apiKey").asText();

        // Developer now manages 2 systems in their portal
        mockMvc.perform(get("/api/v1/developer/clients")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // 7. Admin deletes the developer account -> both API keys immediately return 401 and login fails
        mockMvc.perform(delete("/api/v1/developers/" + devId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/grants/me").header("X-API-Key", rotatedKey1))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/grants/me").header("X-API-Key", key2))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", devEmail,
                                "password", devPass
                        ))))
                .andExpect(status().isUnauthorized());

        assertThat(auditLogRepository.findAll())
                .anyMatch(l -> "DEVELOPER_ACCOUNT_DELETED".equals(l.getAction()));
    }

    private String registerSystem(
            String bearerToken,
            String systemName,
            String deptCode,
            List<Map<String, String>> requestedGrants
    ) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/system-registrations")
                        .header("Authorization", "Bearer " + bearerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "systemName", systemName,
                                "owningDepartmentCode", deptCode,
                                "responsiblePersonName", "System Owner",
                                "responsiblePersonEmail", "owner@buildco.test",
                                "purpose", "Automated document submission and verification",
                                "requestedGrants", requestedGrants
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }

    private IssuedClient activateSystem(String registrationId) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/system-registrations/" + registrationId + "/activate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":90,\"includeSandbox\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return new IssuedClient(
                UUID.fromString(json.get("client").get("id").asText()),
                json.get("apiKey").asText()
        );
    }

    private TestUser createUser(String name, String departmentCode, String position) throws Exception {
        String email = name.toLowerCase().replaceAll("[^a-z0-9]", ".") + "+" + UUID.randomUUID().toString().substring(0, 6) + "@buildco.test";
        MvcResult inviteRes = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name,
                                "email", email,
                                "departmentCode", departmentCode,
                                "position", position
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode inviteJson = objectMapper.readTree(inviteRes.getResponse().getContentAsString());
        UUID userId = UUID.fromString(inviteJson.get("user").get("id").asText());
        String actionUrl = inviteJson.get("actionUrl").asText();
        String setupToken = actionUrl.substring(actionUrl.indexOf("token=") + 6);
        String pass = "concrete blueprint timber arch";

        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", setupToken,
                                "password", pass,
                                "confirmPassword", pass
                        ))))
                .andExpect(status().isOk());

        return new TestUser(userId, email, login(email, pass));
    }

    private UUID getMeId(String bearerToken) throws Exception {
        MvcResult res = mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + bearerToken))
                .andExpect(status().isOk())
                .andReturn();
        return UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private MockMultipartFile sampleTxt(String fileName, String body) {
        return new MockMultipartFile("file", fileName, "text/plain", body.getBytes(StandardCharsets.UTF_8));
    }

    private record TestUser(UUID id, String email, String token) {
    }

    private record IssuedClient(UUID id, String apiKey) {
    }
}
