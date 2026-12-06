package com.sdss.document;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.audit.AuditLogRepository;
import com.sdss.document.port.OcrExtractor;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.TextExtractor;
import com.sdss.document.port.VirusScanner;
import com.sdss.notification.DeliveryResult;
import com.sdss.notification.NotificationPublisher;
import com.sdss.notification.WebhookDispatcher;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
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
class LibraryAndLinksIntegrationTest {

    private static final String ADMIN_EMAIL = "admin@sdss.test";
    private static final String ADMIN_PASSWORD = "initial admin passphrase for tests";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @Autowired
    private AuditLogRepository auditLogRepository;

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
        Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.sent(200));
        Mockito.when(webhookDispatcher.dispatch(any(), any(), anyString(), anyString())).thenReturn(DeliveryResult.sent(200));
    }

    @Test
    void ucBUcCUcDAttachInvoiceToPurchaseOrderAndEnforcePermissionsOnLinks() throws Exception {
        TestUser procHead = createUser("Proc Head", "SALES_PROCUREMENT", "HEAD");
        TestUser procOfficer = createUser("Proc Officer", "SALES_PROCUREMENT", "OFFICER");
        TestUser finOfficer = createUser("Fin Officer", "FINANCE", "OFFICER");
        TestUser hrOfficer = createUser("HR Officer", "HR", "OFFICER");

        // T6 + UC-B: Procurement officer uploads a scanned supplier invoice -> Tesseract reads text
        Mockito.when(ocrExtractor.extractText(any(), eq("image/png")))
                .thenReturn("Supplier Invoice INV-2026-771 Concrete Steel Delivery USD 42000");

        MockMultipartFile scannedInvoice = new MockMultipartFile(
                "file",
                "supplier-invoice-771.png",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/documents")
                        .file(scannedInvoice)
                        .param("collectionCode", "INVOICES_POS")
                        .param("title", "Steel Delivery Supplier Invoice")
                        .param("documentType", "INVOICE")
                        .param("externalReference", "INV-2026-771")
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.extractionMethod").value("TESSERACT_OCR"))
                .andExpect(jsonPath("$.extractedText").value("Supplier Invoice INV-2026-771 Concrete Steel Delivery USD 42000"))
                .andReturn();
        String invoiceId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("id").asText();

        // Register, approve, and activate Procurement System with READ on INVOICES_POS
        String procSysKey = onboardApiClient(
                procHead.token(),
                procHead.token(),
                "Procurement ERP " + UUID.randomUUID().toString().substring(0, 5),
                "SALES_PROCUREMENT",
                List.of(Map.of("collectionCode", "INVOICES_POS", "permission", "READ"))
        );

        // UC-C: Procurement system attaches stored invoice to PO-2026-114 without uploading a second copy
        MvcResult linkRes = mockMvc.perform(post("/api/v1/documents/" + invoiceId + "/links")
                        .header("X-API-Key", procSysKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "recordNumber", "PO-2026-114",
                                "note", "Attached supplier invoice to purchase order"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.recordNumber").value("PO-2026-114"))
                .andExpect(jsonPath("$.systemName").isNotEmpty())
                .andReturn();
        String linkId = objectMapper.readTree(linkRes.getResponse().getContentAsString()).get("id").asText();

        // Duplicate link is rejected with 409
        mockMvc.perform(post("/api/v1/documents/" + invoiceId + "/links")
                        .header("X-API-Key", procSysKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "recordNumber", "PO-2026-114"
                        ))))
                .andExpect(status().isConflict());

        // UC-D: Finance officer searches by attached PO number OR OCR text and downloads the verified invoice
        mockMvc.perform(get("/api/v1/documents")
                        .param("externalReference", "PO-2026-114")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(invoiceId))
                .andExpect(jsonPath("$[0].linkCount").value(1));

        mockMvc.perform(get("/api/v1/documents")
                        .param("q", "Concrete Steel Delivery")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(invoiceId));

        mockMvc.perform(get("/api/v1/documents/" + invoiceId + "/links")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].recordNumber").value("PO-2026-114"));

        mockMvc.perform(get("/api/v1/documents/" + invoiceId + "/file")
                        .header("Authorization", "Bearer " + finOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(content().bytes(new byte[]{1, 2, 3, 4}));

        // ACCESS.md Rules 4 & 5: Unauthorized HR officer gets 404 on link listing, link creation, and 0 results searching PO
        mockMvc.perform(get("/api/v1/documents")
                        .param("q", "PO-2026-114")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/v1/documents/" + invoiceId + "/links")
                        .header("Authorization", "Bearer " + hrOfficer.token()))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/documents/" + invoiceId + "/links")
                        .header("Authorization", "Bearer " + hrOfficer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "systemName", "HR System",
                                "recordNumber", "HR-999"
                        ))))
                .andExpect(status().isNotFound());

        // T12 on links: Procurement system acting on behalf of HR officer gets 404 on links
        mockMvc.perform(get("/api/v1/documents/" + invoiceId + "/links")
                        .header("X-API-Key", procSysKey)
                        .header("X-On-Behalf-Of", hrOfficer.email()))
                .andExpect(status().isNotFound());

        // Permitted user removes link cleanly
        mockMvc.perform(delete("/api/v1/documents/" + invoiceId + "/links/" + linkId)
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isNoContent());

        assertThat(auditLogRepository.findAll())
                .anyMatch(l -> "DOCUMENT_LINK_CREATED".equals(l.getAction()))
                .anyMatch(l -> "DOCUMENT_LINK_DELETED".equals(l.getAction()));
    }

    @Test
    void t4TikaStoppedFallsBackToOcrForPdfAndT7TesseractStoppedKeepsAcceptedPending() throws Exception {
        TestUser procOfficer = createUser("Proc Extraction", "SALES_PROCUREMENT", "OFFICER");

        // T4: Tika stopped on PDF -> falls back to Tesseract OCR and stays ACCEPTED
        Mockito.when(textExtractor.extract(any(), eq("application/pdf")))
                .thenThrow(new IllegalStateException("Tika service unavailable"));
        Mockito.when(ocrExtractor.extractText(any(), eq("application/pdf")))
                .thenReturn("OCR fallback extracted invoice INV-T4-001");

        MockMultipartFile pdf = new MockMultipartFile(
                "file", "t4-invoice.pdf", "application/pdf", "%PDF-1.4 sample".getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/api/v1/documents")
                        .file(pdf)
                        .param("collectionCode", "INVOICES_POS")
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.extractionMethod").value("TESSERACT_OCR"))
                .andExpect(jsonPath("$.extractedText").value("OCR fallback extracted invoice INV-T4-001"));

        // T7: Tesseract stopped on scanned image -> ACCEPTED with extractionMethod = PENDING, then retry succeeds
        Mockito.when(ocrExtractor.extractText(any(), eq("image/jpeg")))
                .thenThrow(new IllegalStateException("Tesseract container stopped"))
                .thenReturn("Recovered OCR text INV-T7-882");

        MockMultipartFile jpg = new MockMultipartFile(
                "file", "t7-scan.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, 1, 2});

        MvcResult t7Res = mockMvc.perform(multipart("/api/v1/documents")
                        .file(jpg)
                        .param("collectionCode", "INVOICES_POS")
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.extractionMethod").value("PENDING"))
                .andReturn();
        String t7Id = objectMapper.readTree(t7Res.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/documents/" + t7Id + "/extract")
                        .header("Authorization", "Bearer " + procOfficer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractionMethod").value("TESSERACT_OCR"))
                .andExpect(jsonPath("$.extractedText").value("Recovered OCR text INV-T7-882"));
    }

    @Test
    void manageEditMoveRule7AndDeleteEnforcement() throws Exception {
        TestUser mktHead = createUser("Mkt Head Move", "MARKETING", "HEAD");
        TestUser mktOfficer = createUser("Mkt Officer Move", "MARKETING", "OFFICER");

        Mockito.when(textExtractor.extract(any(), anyString())).thenReturn("Tender scope text");
        MockMultipartFile file = new MockMultipartFile(
                "file", "draft-tender.txt", "text/plain", "Tender scope text".getBytes(StandardCharsets.UTF_8));

        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/documents")
                        .file(file)
                        .param("collectionCode", "TENDERS")
                        .param("title", "Initial Tender Title")
                        .header("Authorization", "Bearer " + mktOfficer.token()))
                .andExpect(status().isCreated())
                .andReturn();
        String docId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("id").asText();

        // Marketing Officer only has SUBMIT + READ (not MANAGE) -> PATCH and DELETE return 403
        mockMvc.perform(patch("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + mktOfficer.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Unauthorized Edit"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + mktOfficer.token()))
                .andExpect(status().isForbidden());

        // ACCESS.md Rule 7: Marketing Head has MANAGE on TENDERS & CLIENT_CONTRACTS, NOT on FINANCE_RECORDS -> move to FINANCE_RECORDS = 403
        mockMvc.perform(patch("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + mktHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("collectionCode", "FINANCE_RECORDS"))))
                .andExpect(status().isForbidden());

        // Marketing Head has MANAGE on BOTH TENDERS and CLIENT_CONTRACTS -> move + edit succeeds!
        mockMvc.perform(patch("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + mktHead.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Signed Contract Awarded",
                                "externalReference", "DEAL-2026-999",
                                "collectionCode", "CLIENT_CONTRACTS"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Signed Contract Awarded"))
                .andExpect(jsonPath("$.externalReference").value("DEAL-2026-999"))
                .andExpect(jsonPath("$.collectionCode").value("CLIENT_CONTRACTS"));

        // Marketing Head deletes document -> 204 and subsequent GET returns 404
        mockMvc.perform(delete("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + mktHead.token()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/documents/" + docId)
                        .header("Authorization", "Bearer " + mktHead.token()))
                .andExpect(status().isNotFound());

        assertThat(auditLogRepository.findAll())
                .anyMatch(l -> "DOCUMENT_MOVED".equals(l.getAction()))
                .anyMatch(l -> "DOCUMENT_DELETED".equals(l.getAction()));
    }

    private String onboardApiClient(
            String requesterToken,
            String approverToken,
            String systemName,
            String deptCode,
            List<Map<String, String>> requestedGrants
    ) throws Exception {
        MvcResult regRes = mockMvc.perform(post("/api/v1/system-registrations")
                        .header("Authorization", "Bearer " + requesterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "systemName", systemName,
                                "owningDepartmentCode", deptCode,
                                "responsiblePersonName", "System Owner",
                                "responsiblePersonEmail", "sys+" + UUID.randomUUID().toString().substring(0, 5) + "@buildco.test",
                                "purpose", "Sprint 4 library test client",
                                "requestedGrants", requestedGrants
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String regId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/system-registrations/" + regId + "/approve")
                        .header("Authorization", "Bearer " + approverToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        MvcResult actRes = mockMvc.perform(post("/api/v1/system-registrations/" + regId + "/activate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiresInDays\":30,\"includeSandbox\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(actRes.getResponse().getContentAsString()).get("apiKey").asText();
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

    private record TestUser(UUID id, String email, String token) {
    }
}
