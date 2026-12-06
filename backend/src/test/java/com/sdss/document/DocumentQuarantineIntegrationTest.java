package com.sdss.document;

import com.sdss.common.error.ApiException;
import com.sdss.integration.storage.LocalFileStorageAdapter;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.OcrExtractor;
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
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DocumentQuarantineIntegrationTest {

        private static final String ADMIN_EMAIL = "admin@sdss.test";
        private static final String ADMIN_PASSWORD = "initial admin passphrase for tests";

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private ObjectMapper objectMapper;

        @Autowired
        private DocumentRepository documentRepository;

        @Autowired
        private AuthRateLimiter authRateLimiter;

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

        @MockitoSpyBean
        private LocalFileStorageAdapter fileStorage;

        private String adminToken;
        private String staffToken;

        @BeforeEach
        void setUp() throws Exception {
                authRateLimiter.resetAll();
                Mockito.when(notificationPublisher.publish(any())).thenReturn(DeliveryResult.sent(200));
                Mockito.when(webhookDispatcher.dispatch(any(), any(), anyString(), anyString())).thenReturn(DeliveryResult.sent(200));
                adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
                staffToken = createAndActivateStaffUser();
        }

        @Test
        void cleanUploadIsPromotedAndDownloadable() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean: no threats"));

                MockMultipartFile file = new MockMultipartFile(
                                "file",
                                "tender-summary.txt",
                                "text/plain",
                                "Construction tender scope summary".getBytes(StandardCharsets.UTF_8));

                MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/documents")
                                .file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                                .andExpect(jsonPath("$.scanStatus").value("CLEAN"))
                                .andExpect(jsonPath("$.storageZone").value("CLEAN_VAULT"))
                                .andExpect(jsonPath("$.downloadable").value(true))
                                .andReturn();

                UUID id = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString())
                                .get("id").asText());

                mockMvc.perform(get("/api/v1/documents/" + id + "/file")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isOk())
                                .andExpect(content().string("Construction tender scope summary"));
        }

        @Test
        void docxUsesTikaAndExtractedTextCanBeSearched() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
                Mockito.when(textExtractor.extract(any(),
                                eq("application/vnd.openxmlformats-officedocument.wordprocessingml.document")))
                                .thenReturn("Supplier agreement reference NORTH-418");
                MockMultipartFile file = new MockMultipartFile("file", "agreement.docx",
                                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                                "docx-bytes".getBytes(StandardCharsets.UTF_8));

                MvcResult result = mockMvc.perform(multipart("/api/v1/documents").file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                                .andExpect(jsonPath("$.extractionMethod").value("TIKA"))
                                .andExpect(jsonPath("$.extractedText").value("Supplier agreement reference NORTH-418"))
                                .andReturn();
                UUID id = UUID.fromString(
                                objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText());

                mockMvc.perform(get("/api/v1/documents").param("q", "north-418")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$[0].id").value(id.toString()));
        }

        @Test
        void imageUsesTesseractOcr() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
                Mockito.when(ocrExtractor.extractText(any(), eq("image/png"))).thenReturn("Scanned invoice INV-2087");
                MockMultipartFile file = new MockMultipartFile("file", "invoice.png", "image/png",
                                new byte[] { 1, 2, 3 });

                mockMvc.perform(multipart("/api/v1/documents").file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.extractionMethod").value("TESSERACT_OCR"))
                                .andExpect(jsonPath("$.extractedText").value("Scanned invoice INV-2087"));
        }

        @Test
        void shortPdfTextFallsBackFromTikaToOcr() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
                Mockito.when(textExtractor.extract(any(), eq("application/pdf"))).thenReturn("Short text");
                Mockito.when(ocrExtractor.extractText(any(), eq("application/pdf")))
                                .thenReturn("Scanned invoice INV-9912 with page text");
                MockMultipartFile file = new MockMultipartFile("file", "scan.pdf", "application/pdf",
                                "%PDF-sample".getBytes(StandardCharsets.UTF_8));

                mockMvc.perform(multipart("/api/v1/documents").file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.extractionMethod").value("TESSERACT_OCR"))
                                .andExpect(jsonPath("$.extractedText")
                                                .value("Scanned invoice INV-9912 with page text"));
        }

        @Test
        void tikaFailureKeepsCleanUploadAcceptedAndMarksExtractionPending() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
                Mockito.when(textExtractor.extract(any(), anyString()))
                                .thenThrow(new IllegalStateException("Tika unavailable"));
                MockMultipartFile file = new MockMultipartFile("file", "agreement.txt", "text/plain",
                                "record text".getBytes(StandardCharsets.UTF_8));

                mockMvc.perform(multipart("/api/v1/documents").file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                                .andExpect(jsonPath("$.extractionMethod").value("PENDING"));
        }

        @Test
        void pendingExtractionCanBeRetriedByTheDocumentOwner() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
                Mockito.when(textExtractor.extract(any(), eq("text/plain")))
                                .thenThrow(new IllegalStateException("Tika unavailable"))
                                .thenReturn("The Tika service is back and this record is searchable");
                MockMultipartFile file = new MockMultipartFile("file", "retry.txt", "text/plain",
                                "record text".getBytes(StandardCharsets.UTF_8));

                MvcResult upload = mockMvc.perform(multipart("/api/v1/documents").file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.extractionMethod").value("PENDING"))
                                .andReturn();
                UUID id = UUID.fromString(
                                objectMapper.readTree(upload.getResponse().getContentAsString()).get("id").asText());

                mockMvc.perform(post("/api/v1/documents/" + id + "/extract")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                                .andExpect(jsonPath("$.extractionMethod").value("TIKA"))
                                .andExpect(jsonPath("$.extractedText")
                                                .value("The Tika service is back and this record is searchable"));
        }

        @Test
        void t2InfectedFileIsRejectedAndDeletedFromDisk() throws Exception {
                Mockito.when(virusScanner.scan(any()))
                                .thenReturn(ScanResult.infected("Eicar-Signature",
                                                "Malware signature detected: Eicar-Signature"));

                MockMultipartFile eicar = new MockMultipartFile(
                                "file",
                                "eicar.txt",
                                "text/plain",
                                "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"
                                                .getBytes(StandardCharsets.US_ASCII));

                MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/documents")
                                .file(eicar)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.status").value("REJECTED"))
                                .andExpect(jsonPath("$.scanStatus").value("INFECTED"))
                                .andExpect(jsonPath("$.storageZone").value("PURGED"))
                                .andExpect(jsonPath("$.downloadable").value(false))
                                .andReturn();

                UUID id = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString())
                                .get("id").asText());
                Document persisted = documentRepository.findById(id).orElseThrow();
                assertThat(persisted.getStoredPath()).isNull();

                mockMvc.perform(get("/api/v1/documents/" + id + "/file")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isConflict());
        }

        @Test
        void t3ScannerUnavailableHoldsInQuarantineBlocksDownloadAndAllowsAdminRescan() throws Exception {
                Mockito.when(virusScanner.scan(any()))
                                .thenReturn(ScanResult.unavailable("ClamAV daemon unreachable"));

                MockMultipartFile file = new MockMultipartFile(
                                "file",
                                "site-blueprint.pdf",
                                "application/pdf",
                                "%PDF-1.4 sample content".getBytes(StandardCharsets.UTF_8));

                MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/documents")
                                .file(file)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.status").value("PENDING_SCAN"))
                                .andExpect(jsonPath("$.scanStatus").value("SCANNER_UNAVAILABLE"))
                                .andExpect(jsonPath("$.storageZone").value("QUARANTINE"))
                                .andExpect(jsonPath("$.downloadable").value(false))
                                .andReturn();

                UUID id = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString())
                                .get("id").asText());
                Document quarantined = documentRepository.findById(id).orElseThrow();
                assertThat(quarantined.getStoredPath()).startsWith("quarantine/");
                Path quarantineFile = Path.of(System.getProperty("java.io.tmpdir"), "sdss-test-quarantine")
                                .resolve(quarantined.getStoredPath().substring("quarantine/".length()));
                assertThat(Files.exists(quarantineFile)).isTrue();

                // Download blocked while PENDING_SCAN
                mockMvc.perform(get("/api/v1/documents/" + id + "/file")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isConflict());

                // ClamAV recovers -> Admin triggers rescan -> ACCEPTED (text redacted for
                // ungranted Admin per ACCESS.md Rule 2)
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean after retry"));
                mockMvc.perform(post("/api/v1/documents/" + id + "/rescan")
                                .header("Authorization", "Bearer " + adminToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                                .andExpect(jsonPath("$.storageZone").value("CLEAN_VAULT"))
                                .andExpect(jsonPath("$.extractedText").isEmpty());

                // Permitted uploader can now download the verified ACCEPTED file
                mockMvc.perform(get("/api/v1/documents/" + id + "/file")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isOk());
        }

        @Test
        void unsupportedExtensionReturns400AndOversizedReturns413() throws Exception {
                MockMultipartFile exeFile = new MockMultipartFile(
                                "file",
                                "payload.exe",
                                "application/octet-stream",
                                "MZ".getBytes(StandardCharsets.US_ASCII));

                mockMvc.perform(multipart("/api/v1/documents")
                                .file(exeFile)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isBadRequest());

                byte[] oversized = new byte[10 * 1024 * 1024 + 1024];
                MockMultipartFile hugePdf = new MockMultipartFile(
                                "file",
                                "oversized.pdf",
                                "application/pdf",
                                oversized);

                mockMvc.perform(multipart("/api/v1/documents")
                                .file(hugePdf)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isPayloadTooLarge());
        }

        @Test
        void staffCannotInspectOrDownloadAnotherUsersDocument() throws Exception {
                Mockito.when(virusScanner.scan(any())).thenReturn(ScanResult.clean("Clean"));
                String hrToken = createAndActivateStaffUser("HR", "OFFICER");
                MockMultipartFile hrFile = new MockMultipartFile(
                                "file",
                                "hr-letter.txt",
                                "text/plain",
                                "confidential".getBytes(StandardCharsets.UTF_8));

                MvcResult result = mockMvc.perform(multipart("/api/v1/documents")
                                .file(hrFile)
                                .param("collectionCode", "EMPLOYEE_FILES")
                                .header("Authorization", "Bearer " + hrToken))
                                .andExpect(status().isCreated())
                                .andReturn();

                UUID hrDocId = UUID.fromString(
                                objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText());

                // Construction officer cannot read HR's Employee Files document -> 404
                mockMvc.perform(get("/api/v1/documents/" + hrDocId)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isNotFound());

                // System Admin without an explicit grant also gets 404 (ACCESS.md Rule 2)
                mockMvc.perform(get("/api/v1/documents/" + hrDocId)
                                .header("Authorization", "Bearer " + adminToken))
                                .andExpect(status().isNotFound());
        }

        @Test
        void t8StorageUnavailableReturns503AndDoesNotPersistDocument()
                        throws Exception {

                long documentsBefore = documentRepository.count();

                Mockito.doThrow(new ApiException(
                                HttpStatus.SERVICE_UNAVAILABLE,
                                "Document storage is currently unavailable. Please try again later.")).when(fileStorage)
                                .storeInQuarantine(
                                                any(),
                                                anyString(),
                                                anyString(),
                                                any(UUID.class));

                MockMultipartFile file = new MockMultipartFile(
                                "file",
                                "storage-failure.pdf",
                                "application/pdf",
                                "%PDF-1.4 storage failure test"
                                                .getBytes(StandardCharsets.UTF_8));

                mockMvc.perform(multipart("/api/v1/documents")
                                .file(file)
                                .param("collectionCode", "PROJECT_SITE_DOCS")
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isServiceUnavailable())
                                .andExpect(jsonPath("$.message").value(
                                                "Document storage is currently unavailable. Please try again later."));

                assertThat(documentRepository.count())
                                .isEqualTo(documentsBefore);

                Mockito.verifyNoInteractions(virusScanner);
        }

        private String createAndActivateStaffUser() throws Exception {
                return createAndActivateStaffUser("CONSTRUCTION", "OFFICER");
        }

        private String createAndActivateStaffUser(String departmentCode, String position) throws Exception {
                String email = "staff.doc+" + UUID.randomUUID() + "@buildco.test";
                MvcResult inviteRes = mockMvc.perform(post("/api/v1/users")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "name", "Tariq Mansoor",
                                                "email", email,
                                                "departmentCode", departmentCode,
                                                "position", position))))
                                .andExpect(status().isCreated())
                                .andReturn();

                String actionUrl = objectMapper.readTree(inviteRes.getResponse().getContentAsString()).get("actionUrl")
                                .asText();
                String setupToken = actionUrl.substring(actionUrl.indexOf("token=") + 6);
                String pass = "concrete blueprint timber arch";

                mockMvc.perform(post("/api/v1/auth/setup-password")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "token", setupToken,
                                                "password", pass,
                                                "confirmPassword", pass))))
                                .andExpect(status().isOk());

                return login(email, pass);
        }

        private String login(String email, String password) throws Exception {
                MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "email", email,
                                                "password", password))))
                                .andExpect(status().isOk())
                                .andReturn();
                JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
                return json.get("accessToken").asText();
        }
}
