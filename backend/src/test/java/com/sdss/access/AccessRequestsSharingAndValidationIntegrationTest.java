package com.sdss.access;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.document.port.OcrExtractor;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.TextExtractor;
import com.sdss.document.port.VirusScanner;
import com.sdss.notification.DeliveryResult;
import com.sdss.notification.NotificationPublisher;
import com.sdss.notification.UserNotificationService;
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
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccessRequestsSharingAndValidationIntegrationTest {

    private static final String ADMIN_EMAIL = "admin@sdss.test";
    private static final String ADMIN_PASSWORD = "initial admin passphrase for tests";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @Autowired
    private DocumentCollectionRepository collectionRepository;

    @Autowired
    private UserNotificationService userNotificationService;

    @MockitoBean
    private VirusScanner virusScanner;

    @MockitoBean
    private TextExtractor textExtractor;

    @MockitoBean
    private OcrExtractor ocrExtractor;

    @MockitoBean
    private NotificationPublisher notificationPublisher;

    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        authRateLimiter.resetAll();
        adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
        Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
        Mockito.when(textExtractor.extract(any(), anyString())).thenReturn("Quarterly safety and invoice details");
        Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        Mockito.when(notificationPublisher.publishToTopic(anyString(), anyString(), anyString(), anyString(), any()))
                .thenReturn(DeliveryResult.sent(200));
    }

    @Test
    void userOnboardingEnforcesStrictDepartmentPositionAndRoleValidation() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        // Executives cannot have OFFICER position
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bad Exec Officer",
                                "email", "bad.exec." + suffix + "@sdss.test",
                                "departmentCode", "EXECUTIVES",
                                "position", "OFFICER"
                        ))))
                .andExpect(status().isBadRequest());

        // Standard department cannot have SYSTEM_ADMIN position
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bad Finance Admin",
                                "email", "bad.fin." + suffix + "@sdss.test",
                                "departmentCode", "FINANCE",
                                "position", "SYSTEM_ADMIN"
                        ))))
                .andExpect(status().isBadRequest());

        // Administration cannot have HEAD or OFFICER position
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bad Admin Officer",
                                "email", "bad.adm." + suffix + "@sdss.test",
                                "departmentCode", "ADMINISTRATION",
                                "position", "OFFICER"
                        ))))
                .andExpect(status().isBadRequest());

        // Contradictory role + position is rejected (Department Head + ADMIN role)
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bad Role Mix",
                                "email", "bad.mix." + suffix + "@sdss.test",
                                "departmentCode", "FINANCE",
                                "position", "HEAD",
                                "role", "ADMIN"
                        ))))
                .andExpect(status().isBadRequest());

        // Valid Executive (HEAD in EXECUTIVES) succeeds and derives STAFF role automatically
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Valid Executive",
                                "email", "valid.exec." + suffix + "@sdss.test",
                                "departmentCode", "EXECUTIVES",
                                "position", "HEAD"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.position").value("HEAD"))
                .andExpect(jsonPath("$.user.role").value("STAFF"));

        // Valid Administration System Admin succeeds and derives ADMIN role automatically
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Valid SysAdmin",
                                "email", "valid.sysadmin." + suffix + "@sdss.test",
                                "departmentCode", "ADMINISTRATION",
                                "position", "SYSTEM_ADMIN"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.position").value("SYSTEM_ADMIN"))
                .andExpect(jsonPath("$.user.role").value("ADMIN"));
    }

    @Test
    void departmentHeadAccessRequestApprovalGrantsAccessAndNotifiesTargetedHeadsViaNtfy() throws Exception {
        UserSession constructionHead = createUserAndLogin("Construction Head", "CONSTRUCTION", "HEAD");
        UserSession financeHead = createUserAndLogin("Finance Head", "FINANCE", "HEAD");
        UserSession constructionOfficer = createUserAndLogin("Construction Officer", "CONSTRUCTION", "OFFICER");

        DocumentCollection financeCol = collectionRepository.findByCodeIgnoreCase("FINANCE_RECORDS").orElseThrow();

        // Only Department Heads (and Admins) can see all collections and use access requests
        mockMvc.perform(get("/api/v1/access-requests")
                        .header("Authorization", "Bearer " + constructionOfficer.token()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/access-requests")
                        .header("Authorization", "Bearer " + constructionOfficer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "collectionId", financeCol.getId().toString(),
                                "permission", "READ",
                                "targetScope", "SELF",
                                "reason", "Officer should not be allowed to request collection permissions"
                        ))))
                .andExpect(status().isForbidden());

        // Construction Head sees all collections including Finance Records
        MvcResult headCols = mockMvc.perform(get("/api/v1/collections")
                        .header("Authorization", "Bearer " + constructionHead.token()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(headCols.getResponse().getContentAsString()).contains("FINANCE_RECORDS");

        // Construction Head requests READ access on Finance Records for their department
        MvcResult createReqRes = mockMvc.perform(post("/api/v1/access-requests")
                        .header("Authorization", "Bearer " + constructionHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "collectionId", financeCol.getId().toString(),
                                "permission", "READ",
                                "targetScope", "DEPARTMENT",
                                "reason", "Need project cost ledger visibility"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();

        String requestId = objectMapper.readTree(createReqRes.getResponse().getContentAsString()).get("id").asText();

        // Finance Head receives a private ntfy + personal notification; Construction Officer does NOT
        verify(notificationPublisher, atLeastOnce()).publishToTopic(
                eq(userNotificationService.topicForUser(financeHead.userId())),
                anyString(),
                anyString(),
                anyString(),
                any()
        );

        mockMvc.perform(get("/api/v1/notifications/me")
                        .header("Authorization", "Bearer " + financeHead.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1))
                .andExpect(jsonPath("$.notifications[0].eventType").value("ACCESS_REQUEST_SUBMITTED"));

        mockMvc.perform(get("/api/v1/notifications/me")
                        .header("Authorization", "Bearer " + constructionOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        // Finance Head approves the request
        mockMvc.perform(post("/api/v1/access-requests/" + requestId + "/decision")
                        .header("Authorization", "Bearer " + financeHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "decision", "APPROVED",
                                "decisionNote", "Approved for Q4 cost reconciliation"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Construction Head receives targeted approval notification
        mockMvc.perform(get("/api/v1/notifications/me")
                        .header("Authorization", "Bearer " + constructionHead.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notifications[0].eventType").value("ACCESS_REQUEST_APPROVED"));

        // Construction Officer now holds READ on FINANCE_RECORDS through approved department grant
        MvcResult effectiveAccess = mockMvc.perform(get("/api/v1/grants/me")
                        .header("Authorization", "Bearer " + constructionOfficer.token()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode collections = objectMapper.readTree(effectiveAccess.getResponse().getContentAsString()).get("collections");
        boolean hasFinanceRead = false;
        for (JsonNode entry : collections) {
            if ("FINANCE_RECORDS".equals(entry.get("collectionCode").asText())) {
                for (JsonNode perm : entry.get("permissions")) {
                    if ("READ".equals(perm.asText())) hasFinanceRead = true;
                }
            }
        }
        assertThat(hasFinanceRead).isTrue();
    }

    @Test
    void officerCanShareSpecificFileAcrossDepartmentsWithTargetedNtfyNotificationAndRevoke() throws Exception {
        UserSession marketingOfficer = createUserAndLogin("Marketing Officer", "MARKETING", "OFFICER");
        UserSession marketingPeer = createUserAndLogin("Marketing Peer", "MARKETING", "OFFICER");
        UserSession hrOfficer = createUserAndLogin("HR Officer", "HR", "OFFICER");
        UserSession bystanderOfficer = createUserAndLogin("Sales Officer", "SALES_PROCUREMENT", "OFFICER");

        // Marketing Officer only sees their own department in directory (NOT HR or Sales)
        MvcResult mktDirRes = mockMvc.perform(get("/api/v1/users/directory")
                        .header("Authorization", "Bearer " + marketingOfficer.token()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(mktDirRes.getResponse().getContentAsString()).contains(marketingPeer.email());
        assertThat(mktDirRes.getResponse().getContentAsString()).doesNotContain(hrOfficer.email());
        assertThat(mktDirRes.getResponse().getContentAsString()).doesNotContain(bystanderOfficer.email());

        // HR Officer sees all departments in directory
        MvcResult hrDirRes = mockMvc.perform(get("/api/v1/users/directory")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(hrDirRes.getResponse().getContentAsString()).contains(marketingOfficer.email());
        assertThat(hrDirRes.getResponse().getContentAsString()).contains(bystanderOfficer.email());

        // Marketing Officer resolves HR Officer from another department by exact work email
        mockMvc.perform(get("/api/v1/users/resolve")
                        .param("email", hrOfficer.email())
                        .header("Authorization", "Bearer " + marketingOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("HR Officer"))
                .andExpect(jsonPath("$.department").value("HR"));

        // Unknown email returns 404
        mockMvc.perform(get("/api/v1/users/resolve")
                        .param("email", "nonexistent@sdss.test")
                        .header("Authorization", "Bearer " + marketingOfficer.token()))
                .andExpect(status().isNotFound());

        // Marketing Officer uploads an accepted document to CLIENT_CONTRACTS
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "acme-agreement.txt",
                MediaType.TEXT_PLAIN_VALUE,
                "Signed Acme Tower contract terms".getBytes(StandardCharsets.UTF_8)
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/documents")
                        .file(file)
                        .param("collectionCode", "CLIENT_CONTRACTS")
                        .param("title", "Acme Tower Agreement")
                        .header("Authorization", "Bearer " + marketingOfficer.token()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.externalReference").isNotEmpty())
                .andReturn();
        JsonNode uploadedJson = objectMapper.readTree(uploadRes.getResponse().getContentAsString());
        String docId = uploadedJson.get("id").asText();
        String autoRecordId = uploadedJson.get("externalReference").asText();
        assertThat(autoRecordId).startsWith("REC-CTR-");

        // HR Officer cannot view the document or see its record ID in link options before sharing
        mockMvc.perform(get("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isNotFound());
        MvcResult hrOptionsBefore = mockMvc.perform(get("/api/v1/documents/link-options")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(hrOptionsBefore.getResponse().getContentAsString()).doesNotContain(autoRecordId);

        // Marketing Officer shares the specific document with HR Officer
        MvcResult shareRes = mockMvc.perform(post("/api/v1/documents/" + docId + "/shares")
                        .header("Authorization", "Bearer " + marketingOfficer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "recipientUserId", hrOfficer.userId().toString(),
                                "note", "Please review staffing clause"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.recipientUserId").value(hrOfficer.userId().toString()))
                .andExpect(jsonPath("$.sharedByName").value("Marketing Officer"))
                .andReturn();
        String shareId = objectMapper.readTree(shareRes.getResponse().getContentAsString()).get("id").asText();

        // HR Officer now sees the auto-generated record ID in link-options (flagged as sharedWithMe), while bystander does NOT
        MvcResult hrOptionsAfter = mockMvc.perform(get("/api/v1/documents/link-options")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(hrOptionsAfter.getResponse().getContentAsString()).contains(autoRecordId);
        MvcResult bystanderOptions = mockMvc.perform(get("/api/v1/documents/link-options")
                        .header("Authorization", "Bearer " + bystanderOfficer.token()))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(bystanderOptions.getResponse().getContentAsString()).doesNotContain(autoRecordId);

        // HR Officer can now read, search, and download that specific file
        mockMvc.perform(get("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Acme Tower Agreement"));

        mockMvc.perform(get("/api/v1/documents/" + docId + "/file")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk());

        // Bystander officer STILL gets 404 and NO notification
        mockMvc.perform(get("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + bystanderOfficer.token()))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/notifications/me")
                        .header("Authorization", "Bearer " + bystanderOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        // HR Officer received the private ntfy + browser notification mentioning sender and department
        verify(notificationPublisher, atLeastOnce()).publishToTopic(
                eq(userNotificationService.topicForUser(hrOfficer.userId())),
                eq("File shared with you"),
                anyString(),
                anyString(),
                any()
        );

        MvcResult notifRes = mockMvc.perform(get("/api/v1/notifications/me")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1))
                .andExpect(jsonPath("$.notifications[0].eventType").value("DOCUMENT_SHARED"))
                .andExpect(jsonPath("$.notifications[0].senderName").value("Marketing Officer"))
                .andExpect(jsonPath("$.notifications[0].senderDepartment").value("Marketing"))
                .andReturn();
        String notifId = objectMapper.readTree(notifRes.getResponse().getContentAsString())
                .get("notifications").get(0).get("id").asText();

        // Marking notification read clears unreadCount
        mockMvc.perform(post("/api/v1/notifications/" + notifId + "/read")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));

        // Revoking the share immediately removes HR Officer's access
        mockMvc.perform(delete("/api/v1/documents/" + docId + "/shares/" + shareId)
                        .header("Authorization", "Bearer " + marketingOfficer.token()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isNotFound());
    }

    private UserSession createUserAndLogin(String name, String departmentCode, String position) throws Exception {
        String email = name.toLowerCase().replace(" ", ".") + "." + UUID.randomUUID().toString().substring(0, 6) + "@sdss.test";
        MvcResult invite = mockMvc.perform(post("/api/v1/users")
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

        JsonNode inviteNode = objectMapper.readTree(invite.getResponse().getContentAsString());
        UUID userId = UUID.fromString(inviteNode.get("user").get("id").asText());
        String actionUrl = inviteNode.get("actionUrl").asText();
        String token = actionUrl.substring(actionUrl.indexOf("token=") + 6);
        String password = "secure passphrase for " + name;

        mockMvc.perform(post("/api/v1/auth/setup-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", token,
                                "password", password,
                                "confirmPassword", password
                        ))))
                .andExpect(status().isOk());

        return new UserSession(userId, email, login(email, password));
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

    private record UserSession(UUID userId, String email, String token) {}
}
