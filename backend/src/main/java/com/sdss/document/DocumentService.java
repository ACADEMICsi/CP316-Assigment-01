package com.sdss.document;

import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiException;
import com.sdss.common.security.JwtPrincipal;
import com.sdss.document.port.FileStorage;
import com.sdss.document.port.OcrExtractor;
import com.sdss.document.port.ScanOutcome;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.TextExtractor;
import com.sdss.document.port.VirusScanner;
import com.sdss.user.User;
import com.sdss.user.UserRepository;
import com.sdss.user.UserRole;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.time.Year;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final UserRepository userRepository;
    private final DocumentValidationService validationService;
    private final FileStorage fileStorage;
    private final VirusScanner virusScanner;
    private final TextExtractor textExtractor;
    private final OcrExtractor ocrExtractor;
    private final AuditService auditService;

    public DocumentService(
            DocumentRepository documentRepository,
            UserRepository userRepository,
            DocumentValidationService validationService,
            FileStorage fileStorage,
            VirusScanner virusScanner,
            TextExtractor textExtractor,
            OcrExtractor ocrExtractor,
            AuditService auditService
    ) {
        this.documentRepository = documentRepository;
        this.userRepository = userRepository;
        this.validationService = validationService;
        this.fileStorage = fileStorage;
        this.virusScanner = virusScanner;
        this.textExtractor = textExtractor;
        this.ocrExtractor = ocrExtractor;
        this.auditService = auditService;
    }

    @Transactional
    public DocumentDtos.DocumentResponse submitDocument(MultipartFile file, JwtPrincipal actor) {
        User owner = userRepository.findById(actor.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User account not found"));

        DocumentValidationService.ValidatedFile validated = validationService.validate(file);

        String quarantinePath;
        try (InputStream uploadStream = file.getInputStream()) {
            quarantinePath = fileStorage.storeInQuarantine(uploadStream, validated.extension());
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read uploaded file stream");
        }

        try {
            Document doc = new Document();
            doc.setId(UUID.randomUUID());
            doc.setReferenceCode(generateReferenceCode());
            doc.setOwnerUserId(owner.getId());
            doc.setOriginalFileName(validated.sanitizedFileName());
            doc.setStoredPath(quarantinePath);
            doc.setMimeType(validated.mimeType());
            doc.setSizeBytes(validated.sizeBytes());
            doc.setStatus(DocumentStatus.RECEIVED);
            doc.setScanStatus(ScanStatus.PENDING);
            doc.setScanDetails("File staged in quarantine for ClamAV inspection");

            doc = documentRepository.save(doc);

            applyClamAvScan(doc, quarantinePath, actor.email(), false);
            doc = documentRepository.save(doc);

            return DocumentDtos.DocumentResponse.from(doc, owner.getName(), owner.getDepartment());
        } catch (RuntimeException ex) {
            if (ex instanceof ApiException) {
                throw ex;
            }
            fileStorage.deleteIfExists(quarantinePath);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public List<DocumentDtos.DocumentResponse> listDocuments(JwtPrincipal actor, String query, DocumentStatus status) {
        boolean isAdmin = UserRole.ADMIN.name().equalsIgnoreCase(actor.role());
        List<Document> docs;
        if (isAdmin) {
            docs = status != null
                    ? documentRepository.findByStatusOrderByCreatedAtDesc(status)
                    : documentRepository.findAllByOrderByCreatedAtDesc();
        } else {
            docs = status != null
                    ? documentRepository.findByOwnerUserIdAndStatusOrderByCreatedAtDesc(actor.userId(), status)
                    : documentRepository.findByOwnerUserIdOrderByCreatedAtDesc(actor.userId());
        }

        String trimmedQuery = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        if (!trimmedQuery.isEmpty()) {
            docs = docs.stream()
                    .filter(d -> d.getOriginalFileName().toLowerCase(Locale.ROOT).contains(trimmedQuery)
                            || d.getReferenceCode().toLowerCase(Locale.ROOT).contains(trimmedQuery)
                            || (d.getExtractedText() != null && d.getExtractedText().toLowerCase(Locale.ROOT).contains(trimmedQuery)))
                    .toList();
        }

        Map<UUID, User> owners = resolveOwners(docs);
        return docs.stream()
                .map(d -> {
                    User owner = owners.get(d.getOwnerUserId());
                    return DocumentDtos.DocumentResponse.from(
                            d,
                            owner != null ? owner.getName() : "Unknown User",
                            owner != null ? owner.getDepartment() : null
                    );
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public DocumentDtos.DocumentResponse getDocument(UUID id, JwtPrincipal actor) {
        Document doc = findAndAuthorize(id, actor);
        User owner = userRepository.findById(doc.getOwnerUserId()).orElse(null);
        return DocumentDtos.DocumentResponse.from(
                doc,
                owner != null ? owner.getName() : "Unknown User",
                owner != null ? owner.getDepartment() : null
        );
    }

    @Transactional
    public DocumentDtos.DocumentResponse retryExtraction(UUID id, JwtPrincipal actor) {
        Document doc = findAndAuthorize(id, actor);
        if (doc.getStatus() != DocumentStatus.ACCEPTED || doc.getStoredPath() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Only accepted documents can be reprocessed");
        }
        extractAcceptedDocument(doc);
        doc = documentRepository.save(doc);
        User owner = userRepository.findById(doc.getOwnerUserId()).orElse(null);
        return DocumentDtos.DocumentResponse.from(
                doc,
                owner != null ? owner.getName() : "Unknown User",
                owner != null ? owner.getDepartment() : null
        );
    }

    @Transactional
    public DocumentDtos.DocumentDownloadPayload downloadDocument(UUID id, JwtPrincipal actor) {
        Document doc = findAndAuthorize(id, actor);

        if (doc.getStatus() != DocumentStatus.ACCEPTED || doc.getStoredPath() == null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Document download is blocked while status is " + doc.getStatus().name() + ". Only ACCEPTED documents may be downloaded"
            );
        }

        Resource resource = fileStorage.loadAsResource(doc.getStoredPath());
        auditService.record(actor.email(), "DOCUMENT_DOWNLOADED", doc.getId(), "Downloaded " + doc.getOriginalFileName());
        return new DocumentDtos.DocumentDownloadPayload(resource, doc.getOriginalFileName(), doc.getMimeType(), doc.getSizeBytes());
    }

    @Transactional
    public DocumentDtos.DocumentResponse rescanDocument(UUID id, JwtPrincipal actor) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));

        if (doc.getStatus() != DocumentStatus.PENDING_SCAN || doc.getStoredPath() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Only PENDING_SCAN documents in quarantine can be rescanned");
        }

        applyClamAvScan(doc, doc.getStoredPath(), actor.email(), true);
        doc = documentRepository.save(doc);

        User owner = userRepository.findById(doc.getOwnerUserId()).orElse(null);
        return DocumentDtos.DocumentResponse.from(
                doc,
                owner != null ? owner.getName() : "Unknown User",
                owner != null ? owner.getDepartment() : null
        );
    }

    private void applyClamAvScan(Document doc, String quarantinePath, String actorEmail, boolean isRescan) {
        ScanResult scanResult;
        try (InputStream scanStream = fileStorage.openStream(quarantinePath)) {
            scanResult = virusScanner.scan(scanStream);
        } catch (IOException ex) {
            doc.setStatus(DocumentStatus.PENDING_SCAN);
            doc.setScanStatus(ScanStatus.SCANNER_UNAVAILABLE);
            doc.setScanDetails("Could not open quarantined file for scan: " + ex.getMessage());
            auditService.record(actorEmail, "DOCUMENT_QUARANTINED_PENDING_SCAN", doc.getId(), doc.getScanDetails());
            return;
        }

        if (scanResult.outcome() == ScanOutcome.CLEAN) {
            String uploadsPath = fileStorage.promoteToUploads(quarantinePath);
            doc.setStoredPath(uploadsPath);
            doc.setStatus(DocumentStatus.ACCEPTED);
            doc.setScanStatus(ScanStatus.CLEAN);
            doc.setScanDetails(scanResult.message());
            doc.setExtractionMethod(ExtractionMethod.PENDING);
            extractAcceptedDocument(doc);
            auditService.record(
                    actorEmail,
                    isRescan ? "DOCUMENT_RESCAN_ACCEPTED" : "DOCUMENT_ACCEPTED",
                    doc.getId(),
                    "ClamAV scan clean for " + doc.getOriginalFileName()
            );
        } else if (scanResult.outcome() == ScanOutcome.INFECTED) {
            fileStorage.deleteIfExists(quarantinePath);
            doc.setStoredPath(null);
            doc.setStatus(DocumentStatus.REJECTED);
            doc.setScanStatus(ScanStatus.INFECTED);
            doc.setScanDetails(scanResult.message());
            doc.setExtractionMethod(null);
            auditService.record(
                    actorEmail,
                    "DOCUMENT_REJECTED_MALWARE",
                    doc.getId(),
                    scanResult.message()
            );
        } else {
            doc.setStatus(DocumentStatus.PENDING_SCAN);
            doc.setScanStatus(ScanStatus.SCANNER_UNAVAILABLE);
            doc.setScanDetails(scanResult.message());
            auditService.record(
                    actorEmail,
                    "DOCUMENT_QUARANTINED_PENDING_SCAN",
                    doc.getId(),
                    scanResult.message()
            );
        }
    }

    private void extractAcceptedDocument(Document doc) {
        try (InputStream content = fileStorage.openStream(doc.getStoredPath())) {
            String mimeType = doc.getMimeType();
            String text;
            ExtractionMethod method;
            if ("image/png".equalsIgnoreCase(mimeType) || "image/jpeg".equalsIgnoreCase(mimeType)) {
                text = ocrExtractor.extractText(content, mimeType);
                method = ExtractionMethod.TESSERACT_OCR;
            } else if ("application/pdf".equalsIgnoreCase(mimeType)) {
                try (InputStream tikaContent = fileStorage.openStream(doc.getStoredPath())) {
                    text = textExtractor.extract(tikaContent, mimeType);
                } catch (RuntimeException | IOException tikaFailure) {
                    text = null;
                }
                if (text == null || text.trim().length() < 20) {
                    text = ocrExtractor.extractText(content, mimeType);
                    method = ExtractionMethod.TESSERACT_OCR;
                } else {
                    method = ExtractionMethod.TIKA;
                }
            } else {
                text = textExtractor.extract(content, mimeType);
                method = ExtractionMethod.TIKA;
            }
            doc.setExtractedText(text == null ? "" : text.trim());
            doc.setExtractionMethod(method);
        } catch (RuntimeException | IOException extractionFailure) {
            doc.setExtractedText(null);
            doc.setExtractionMethod(ExtractionMethod.PENDING);
        }
    }

    private Document findAndAuthorize(UUID id, JwtPrincipal actor) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));
        boolean isAdmin = UserRole.ADMIN.name().equalsIgnoreCase(actor.role());
        if (!isAdmin && !doc.getOwnerUserId().equals(actor.userId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Document not found");
        }
        return doc;
    }

    private Map<UUID, User> resolveOwners(List<Document> docs) {
        List<UUID> ownerIds = docs.stream().map(Document::getOwnerUserId).distinct().toList();
        return userRepository.findAllById(ownerIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
    }

    private String generateReferenceCode() {
        String token = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase(Locale.ROOT);
        return "SDSS-" + Year.now().getValue() + "-" + token;
    }
}
