package com.sdss.document;

import com.sdss.access.AccessGrant;
import com.sdss.access.AccessGrantRepository;
import com.sdss.access.AccessPolicy;
import com.sdss.access.DocumentCollection;
import com.sdss.access.DocumentCollectionRepository;
import com.sdss.access.PrincipalType;
import com.sdss.audit.AuditService;
import com.sdss.common.health.HealthDtos;
import com.sdss.notification.DeliveryChannel;
import com.sdss.notification.NotificationDelivery;
import com.sdss.notification.NotificationDeliveryRepository;
import com.sdss.notification.NotificationService;
import com.sdss.notification.UserNotificationService;
import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import com.sdss.document.port.FileStorage;
import com.sdss.document.port.OcrExtractor;
import com.sdss.document.port.ScanOutcome;
import com.sdss.document.port.ScanResult;
import com.sdss.document.port.TextExtractor;
import com.sdss.document.port.VirusScanner;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientRepository;
import com.sdss.user.Department;
import com.sdss.user.DepartmentRepository;
import com.sdss.user.User;
import com.sdss.user.UserRepository;
import com.sdss.user.UserRole;
import com.sdss.user.UserStatus;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.Year;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final DocumentLinkRepository documentLinkRepository;
    private final DocumentShareRepository documentShareRepository;
    private final DocumentCollectionRepository collectionRepository;
    private final AccessGrantRepository accessGrantRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final ApiClientRepository apiClientRepository;
    private final AccessPolicy accessPolicy;
    private final DocumentValidationService validationService;
    private final FileStorage fileStorage;
    private final VirusScanner virusScanner;
    private final TextExtractor textExtractor;
    private final OcrExtractor ocrExtractor;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final NotificationDeliveryRepository notificationDeliveryRepository;
    private final UserNotificationService userNotificationService;

    public DocumentService(
            DocumentRepository documentRepository,
            DocumentLinkRepository documentLinkRepository,
            DocumentShareRepository documentShareRepository,
            DocumentCollectionRepository collectionRepository,
            AccessGrantRepository accessGrantRepository,
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            ApiClientRepository apiClientRepository,
            AccessPolicy accessPolicy,
            DocumentValidationService validationService,
            FileStorage fileStorage,
            VirusScanner virusScanner,
            TextExtractor textExtractor,
            OcrExtractor ocrExtractor,
            AuditService auditService,
            NotificationService notificationService,
            NotificationDeliveryRepository notificationDeliveryRepository,
            UserNotificationService userNotificationService) {
        this.documentRepository = documentRepository;
        this.documentLinkRepository = documentLinkRepository;
        this.documentShareRepository = documentShareRepository;
        this.collectionRepository = collectionRepository;
        this.accessGrantRepository = accessGrantRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.apiClientRepository = apiClientRepository;
        this.accessPolicy = accessPolicy;
        this.validationService = validationService;
        this.fileStorage = fileStorage;
        this.virusScanner = virusScanner;
        this.textExtractor = textExtractor;
        this.ocrExtractor = ocrExtractor;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.notificationDeliveryRepository = notificationDeliveryRepository;
        this.userNotificationService = userNotificationService;
    }

    @Transactional
    public DocumentDtos.DocumentResponse submitDocument(
            MultipartFile file,
            AccessCaller caller,
            String collectionCode,
            UUID collectionId,
            String title,
            String documentType,
            String externalReference,
            UUID subjectUserId,
            String subjectUserEmail) {
        // 1. Validate caller identity
        User humanOwner = null;
        if (caller.isUser()) {
            humanOwner = userRepository.findById(caller.userId())
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User account not found"));
        }

        // 2. Resolve target collection and enforce SUBMIT permission BEFORE accepting
        // file
        DocumentCollection targetCollection = resolveTargetCollection(caller, collectionCode, collectionId);
        if (!accessPolicy.canSubmit(caller, targetCollection.getId())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You do not have SUBMIT permission on collection " + targetCollection.getName());
        }

        // 3. Resolve optional subject user (ACCESS.md Rule 10)
        UUID resolvedSubjectUserId = resolveSubjectUserId(caller, targetCollection, subjectUserId, subjectUserEmail);

        // 4. Validate uploaded file (format, MIME, size <= 10 MB)
        DocumentValidationService.ValidatedFile validated = validationService.validate(file);

        byte[] fileBytes;
        try {
            fileBytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read uploaded file stream");
        }
        String checksum = sha256Hex(fileBytes);

        // 5. Stage in quarantine
        UUID documentId = UUID.randomUUID();

        String quarantinePath = fileStorage.storeInQuarantine(
                new ByteArrayInputStream(fileBytes),
                validated.extension(),
                targetCollection.getCode(),
                documentId);

        try {
            Document doc = new Document();
            doc.setId(documentId);
            doc.setReferenceCode(generateReferenceCode());
            doc.setOwnerUserId(humanOwner != null ? humanOwner.getId() : null);
            doc.setApiClientId(caller.apiClientId());
            doc.setSubmittedOnBehalfOfUserId(caller.onBehalfOfUserId());
            doc.setCollectionId(targetCollection.getId());
            doc.setTitle(title != null && !title.isBlank() ? title.trim() : validated.sanitizedFileName());
            doc.setDocumentType(documentType != null && !documentType.isBlank() ? documentType.trim() : null);
            doc.setExternalReference(
                    externalReference != null && !externalReference.isBlank()
                            ? externalReference.trim()
                            : generateExternalReference(targetCollection.getCode()));
            doc.setSubjectUserId(resolvedSubjectUserId);
            doc.setChecksum(checksum);
            doc.setOriginalFileName(validated.sanitizedFileName());
            doc.setStoredPath(quarantinePath);
            doc.setMimeType(validated.mimeType());
            doc.setSizeBytes(validated.sizeBytes());
            doc.setStatus(DocumentStatus.RECEIVED);
            doc.setScanStatus(ScanStatus.PENDING);
            doc.setScanDetails("File staged in quarantine for ClamAV inspection");

            doc = documentRepository.save(doc);

            applyClamAvScan(doc, quarantinePath, caller.auditActor(), false);
            doc = documentRepository.save(doc);

            return toResponse(doc, humanOwner, caller.apiClientName(), targetCollection, false, 0L);
        } catch (RuntimeException ex) {
            try {
                fileStorage.deleteIfExists(quarantinePath);
            } catch (RuntimeException cleanupFailure) {
                ex.addSuppressed(cleanupFailure);
            }
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public List<DocumentDtos.DocumentResponse> listDocuments(
            AccessCaller caller,
            String query,
            DocumentStatus status,
            String collectionFilter,
            String externalReference) {
        UUID resolvedCollectionFilter = resolveOptionalCollectionFilter(collectionFilter);
        if (collectionFilter != null && !collectionFilter.isBlank() && resolvedCollectionFilter == null) {
            return Collections.emptyList();
        }

        AccessPolicy.DocumentReadScope scope = accessPolicy.buildReadScope(caller);
        if (scope.isEmpty()) {
            return Collections.emptyList();
        }

        List<Document> docs = documentRepository.findAll(
                DocumentSpecifications.visibleAndMatching(
                        scope,
                        resolvedCollectionFilter,
                        status,
                        externalReference,
                        query),
                Sort.by(Sort.Direction.DESC, "createdAt"));

        if (docs.isEmpty()) {
            return Collections.emptyList();
        }

        Map<UUID, User> owners = resolveOwners(docs);
        Map<UUID, ApiClient> clients = resolveClients(docs);
        Map<UUID, DocumentCollection> collections = resolveCollections(docs);
        Map<UUID, Long> linkCounts = resolveLinkCounts(docs);

        return docs.stream()
                .map(d -> {
                    User owner = d.getOwnerUserId() != null ? owners.get(d.getOwnerUserId()) : null;
                    ApiClient client = d.getApiClientId() != null ? clients.get(d.getApiClientId()) : null;
                    DocumentCollection col = d.getCollectionId() != null ? collections.get(d.getCollectionId()) : null;
                    long links = linkCounts.getOrDefault(d.getId(), 0L);
                    return toResponse(d, owner, client != null ? client.getName() : null, col, false, links);
                })
                .toList();
    }

    @Transactional
    public DocumentDtos.DocumentResponse getDocument(UUID id, AccessCaller caller) {
        Document doc = findAndAuthorize(id, caller);
        if (caller.isApiClient()) {
            auditService.record(
                    caller.auditActor(),
                    "DOCUMENT_ACCESSED",
                    doc.getId(),
                    "Read document metadata " + doc.getReferenceCode());
        }
        return toSingleResponse(doc, false);
    }

    @Transactional
    public DocumentDtos.ExtractedTextResponse getExtractedText(UUID id, AccessCaller caller) {
        Document doc = findAndAuthorize(id, caller);
        DocumentCollection col = doc.getCollectionId() != null
                ? collectionRepository.findById(doc.getCollectionId()).orElse(null)
                : null;

        auditService.record(
                caller.auditActor(),
                "DOCUMENT_TEXT_ACCESSED",
                doc.getId(),
                "Accessed extracted text for " + doc.getReferenceCode());

        String text = doc.getExtractedText();
        return new DocumentDtos.ExtractedTextResponse(
                doc.getId(),
                doc.getReferenceCode(),
                doc.getCollectionId(),
                col != null ? col.getCode() : null,
                col != null ? col.getName() : null,
                doc.getOriginalFileName(),
                doc.getTitle(),
                doc.getExternalReference(),
                doc.getStatus(),
                doc.getScanStatus(),
                doc.getExtractionMethod(),
                text,
                text != null ? text.length() : 0,
                doc.getChecksum(),
                doc.getUpdatedAt());
    }

    @Transactional
    public DocumentDtos.DocumentResponse retryExtraction(UUID id, AccessCaller caller) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));
        boolean canRead = accessPolicy.canReadDocument(caller, doc);
        if (!canRead && !caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Document not found");
        }
        if (doc.getStatus() != DocumentStatus.ACCEPTED || doc.getStoredPath() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Only accepted documents can be reprocessed");
        }
        extractAcceptedDocument(doc);
        doc = documentRepository.save(doc);
        auditService.record(
                caller.auditActor(),
                "DOCUMENT_EXTRACTION_RETRIED",
                doc.getId(),
                "Extraction method: " + (doc.getExtractionMethod() != null ? doc.getExtractionMethod().name() : "PENDING"));
        return toSingleResponse(doc, !canRead);
    }

    @Transactional
    public DocumentDtos.DocumentDownloadPayload downloadDocument(UUID id, AccessCaller caller) {
        Document doc = findAndAuthorize(id, caller);

        if (doc.getStatus() != DocumentStatus.ACCEPTED || doc.getStoredPath() == null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Document download is blocked while status is " + doc.getStatus().name()
                            + ". Only ACCEPTED documents may be downloaded");
        }

        Resource resource = fileStorage.loadAsResource(doc.getStoredPath());
        auditService.record(caller.auditActor(), "DOCUMENT_DOWNLOADED", doc.getId(),
                "Downloaded " + doc.getOriginalFileName());
        return new DocumentDtos.DocumentDownloadPayload(resource, doc.getOriginalFileName(), doc.getMimeType(),
                doc.getSizeBytes());
    }

    @Transactional
    public DocumentDtos.DocumentResponse rescanDocument(UUID id, AccessCaller caller) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));

        boolean canManage = doc.getCollectionId() != null
                && accessPolicy.canManageCollection(caller, doc.getCollectionId());
        if (!caller.isSystemAdmin() && !canManage) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Only administrators or collection managers can trigger quarantine rescans");
        }

        if (doc.getStatus() != DocumentStatus.PENDING_SCAN || doc.getStoredPath() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Only PENDING_SCAN documents in quarantine can be rescanned");
        }

        applyClamAvScan(doc, doc.getStoredPath(), caller.auditActor(), true);
        doc = documentRepository.save(doc);

        // ACCESS.md Rule 2: Admin without a read grant on this collection must not
        // receive extracted document text.
        boolean redactText = !accessPolicy.canReadDocument(caller, doc);
        return toSingleResponse(doc, redactText);
    }

    @Transactional
    public DocumentDtos.DocumentLinkResponse createLink(
            UUID documentId,
            DocumentDtos.CreateLinkRequest request,
            AccessCaller caller) {
        Document doc = findAndAuthorize(documentId, caller);

        if (doc.getStatus() != DocumentStatus.ACCEPTED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Only accepted documents can be attached to business records");
        }

        String systemName = (request.systemName() != null && !request.systemName().isBlank())
                ? request.systemName().trim()
                : (caller.isApiClient() ? caller.apiClientName() : null);
        if (systemName == null || systemName.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "System name is required");
        }
        String recordNumber = request.recordNumber().trim();
        String note = (request.note() != null && !request.note().isBlank()) ? request.note().trim() : null;

        if (documentLinkRepository
                .findByDocumentIdAndSystemNameIgnoreCaseAndRecordNumberIgnoreCase(documentId, systemName, recordNumber)
                .isPresent()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "This document is already linked to " + systemName + " record " + recordNumber);
        }

        DocumentLink link = new DocumentLink(
                UUID.randomUUID(),
                documentId,
                systemName,
                recordNumber,
                note,
                caller.auditActor(),
                Instant.now());
        link = documentLinkRepository.save(link);

        auditService.record(
                caller.auditActor(),
                "DOCUMENT_LINK_CREATED",
                documentId,
                "Linked " + doc.getReferenceCode() + " to " + systemName + " record " + recordNumber);

        return DocumentDtos.DocumentLinkResponse.from(link);
    }

    @Transactional
    public List<DocumentDtos.DocumentLinkResponse> listLinks(UUID documentId, AccessCaller caller) {
        Document doc = findAndAuthorize(documentId, caller);
        if (caller.isApiClient()) {
            auditService.record(
                    caller.auditActor(),
                    "DOCUMENT_LINKS_ACCESSED",
                    doc.getId(),
                    "Listed business record links for " + doc.getReferenceCode());
        }
        return documentLinkRepository.findByDocumentIdOrderByCreatedAtDesc(documentId)
                .stream()
                .map(DocumentDtos.DocumentLinkResponse::from)
                .toList();
    }

    @Transactional
    public void deleteLink(UUID documentId, UUID linkId, AccessCaller caller) {
        Document doc = findAndAuthorize(documentId, caller);
        DocumentLink link = documentLinkRepository.findByIdAndDocumentId(linkId, documentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document link not found"));

        documentLinkRepository.delete(link);
        auditService.record(
                caller.auditActor(),
                "DOCUMENT_LINK_DELETED",
                doc.getId(),
                "Removed link to " + link.getSystemName() + " record " + link.getRecordNumber());
    }

    @Transactional(readOnly = true)
    public DocumentDtos.LinkOptionsResponse getLinkOptions(AccessCaller caller, UUID collectionId) {
        Instant now = Instant.now();
        Map<UUID, String> deptNames = departmentRepository.findAll().stream()
                .collect(Collectors.toMap(Department::getId, Department::getName));
        Map<UUID, String> colNames = collectionRepository.findAll().stream()
                .collect(Collectors.toMap(DocumentCollection::getId, DocumentCollection::getName));

        // 1. Registered active external systems (highlight those granted access to this collection)
        Set<UUID> connectedClientIds = new HashSet<>();
        if (collectionId != null) {
            for (AccessGrant g : accessGrantRepository.findByCollectionIdOrderByCreatedAtDesc(collectionId)) {
                if (g.getPrincipalType() == PrincipalType.API_CLIENT && g.isActiveAt(now)) {
                    connectedClientIds.add(g.getPrincipalId());
                }
            }
        }

        Map<String, DocumentDtos.LinkSystemOption> systemsByLower = new LinkedHashMap<>();
        List<ApiClient> usableClients = apiClientRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(c -> c.isUsableAt(now))
                .sorted(Comparator
                        .comparing((ApiClient c) -> !connectedClientIds.contains(c.getId()))
                        .thenComparing(ApiClient::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
        for (ApiClient client : usableClients) {
            systemsByLower.putIfAbsent(
                    client.getName().toLowerCase(Locale.ROOT),
                    new DocumentDtos.LinkSystemOption(
                            client.getName(),
                            deptNames.get(client.getOwningDepartmentId()),
                            connectedClientIds.contains(client.getId()),
                            true
                    )
            );
        }

        // 2. Records strictly from documents visible to this caller (own department + shared with them)
        Map<String, DocumentDtos.LinkRecordOption> recordsByKey = new LinkedHashMap<>();
        AccessPolicy.DocumentReadScope scope = accessPolicy.buildReadScope(caller);
        if (!scope.isEmpty()) {
            List<Document> visibleDocs = documentRepository.findAll(
                    DocumentSpecifications.visibleAndMatching(scope, null, null, null, null),
                    Sort.by(Sort.Direction.DESC, "createdAt")
            );
            Map<UUID, Document> docById = new HashMap<>();
            List<UUID> visibleIds = new ArrayList<>();
            for (Document d : visibleDocs) {
                docById.put(d.getId(), d);
                visibleIds.add(d.getId());
                if (d.getExternalReference() != null && !d.getExternalReference().isBlank()) {
                    String ref = d.getExternalReference().trim();
                    String key = ref.toLowerCase(Locale.ROOT);
                    recordsByKey.putIfAbsent(key, new DocumentDtos.LinkRecordOption(
                            ref,
                            null,
                            d.getId(),
                            d.getTitle() != null && !d.getTitle().isBlank() ? d.getTitle() : d.getOriginalFileName(),
                            colNames.getOrDefault(d.getCollectionId(), ""),
                            scope.sharedDocumentIds().contains(d.getId())
                    ));
                }
            }

            if (!visibleIds.isEmpty()) {
                for (DocumentLink link : documentLinkRepository.findByDocumentIdInOrderByCreatedAtDesc(visibleIds)) {
                    if (link.getSystemName() != null && !link.getSystemName().isBlank()) {
                        systemsByLower.putIfAbsent(
                                link.getSystemName().trim().toLowerCase(Locale.ROOT),
                                new DocumentDtos.LinkSystemOption(
                                        link.getSystemName().trim(),
                                        null,
                                        false,
                                        false
                                )
                        );
                    }
                    if (link.getRecordNumber() != null && !link.getRecordNumber().isBlank()) {
                        String ref = link.getRecordNumber().trim();
                        String key = ref.toLowerCase(Locale.ROOT);
                        Document linkedDoc = docById.get(link.getDocumentId());
                        recordsByKey.putIfAbsent(key, new DocumentDtos.LinkRecordOption(
                                ref,
                                link.getSystemName(),
                                link.getDocumentId(),
                                linkedDoc != null
                                        ? (linkedDoc.getTitle() != null && !linkedDoc.getTitle().isBlank()
                                                ? linkedDoc.getTitle()
                                                : linkedDoc.getOriginalFileName())
                                        : null,
                                linkedDoc != null ? colNames.getOrDefault(linkedDoc.getCollectionId(), "") : "",
                                scope.sharedDocumentIds().contains(link.getDocumentId())
                        ));
                    }
                }
            }
        }

        return new DocumentDtos.LinkOptionsResponse(
                new ArrayList<>(systemsByLower.values()),
                new ArrayList<>(recordsByKey.values())
        );
    }

    private String generateExternalReference(String collectionCode) {
        String prefix = switch (collectionCode == null ? "" : collectionCode.trim().toUpperCase(Locale.ROOT)) {
            case "CLIENT_CONTRACTS" -> "CTR";
            case "TENDERS" -> "TND";
            case "INVOICES_POS" -> "INV";
            case "FINANCE_RECORDS" -> "FIN";
            case "EMPLOYEE_FILES" -> "EMP";
            case "PROJECT_SITE_DOCS" -> "SITE";
            case "SANDBOX" -> "SBX";
            default -> {
                String clean = (collectionCode == null ? "DOC" : collectionCode).replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
                yield clean.isEmpty() ? "DOC" : clean.substring(0, Math.min(4, clean.length()));
            }
        };
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase(Locale.ROOT);
        return "REC-" + prefix + "-" + Year.now().getValue() + "-" + suffix;
    }

    @Transactional
    public DocumentDtos.DocumentShareResponse shareDocument(
            UUID documentId,
            DocumentDtos.CreateShareRequest request,
            AccessCaller caller) {
        if (!caller.isUser() || caller.isDeveloper()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only internal staff accounts can share documents");
        }
        Document doc = findAndAuthorize(documentId, caller);
        if (doc.getStatus() != DocumentStatus.ACCEPTED) {
            throw new ApiException(HttpStatus.CONFLICT, "Only accepted (malware-verified) documents can be shared");
        }
        if (request.expiresAt() != null && request.expiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Share expiration time must be in the future");
        }
        User sender = userRepository.findById(caller.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));

        User recipient;
        if (request.recipientUserId() != null) {
            recipient = userRepository.findById(request.recipientUserId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Recipient user not found"));
        } else if (request.recipientEmail() != null && !request.recipientEmail().isBlank()) {
            recipient = userRepository.findByEmailIgnoreCase(request.recipientEmail().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No active colleague found with that work email"));
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select a colleague or provide their work email");
        }

        if (caller.userId().equals(recipient.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You already have access to this document");
        }
        if (recipient.getStatus() != UserStatus.ACTIVE || recipient.getRole() == UserRole.DEVELOPER) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Documents can only be shared with active internal colleagues");
        }

        String cleanNote = request.note() != null && !request.note().isBlank() ? request.note().trim() : null;
        Instant now = Instant.now();
        DocumentShare share = documentShareRepository
                .findByDocumentIdAndSharedWithUserId(doc.getId(), recipient.getId())
                .map(existing -> {
                    existing.setSharedByUserId(sender.getId());
                    existing.setNote(cleanNote);
                    existing.setExpiresAt(request.expiresAt());
                    return documentShareRepository.save(existing);
                })
                .orElseGet(() -> documentShareRepository.save(new DocumentShare(
                        UUID.randomUUID(),
                        doc.getId(),
                        recipient.getId(),
                        sender.getId(),
                        cleanNote,
                        request.expiresAt(),
                        now
                )));

        String collectionName = doc.getCollectionId() == null ? "Unknown Collection"
                : collectionRepository.findById(doc.getCollectionId())
                        .map(DocumentCollection::getName)
                        .orElse("Unknown Collection");
        String senderDept = sender.getDepartment() != null ? sender.getDepartment() : "another department";
        String displayName = (doc.getTitle() != null && !doc.getTitle().isBlank())
                ? doc.getTitle()
                : doc.getOriginalFileName();

        auditService.record(
                caller.auditActor(),
                "DOCUMENT_SHARED",
                doc.getId(),
                "Shared " + doc.getReferenceCode() + " with " + recipient.getEmail()
                        + (cleanNote != null ? " - " + cleanNote : ""));

        // Deliver targeted per-user notification ONLY to the recipient via ntfy + live SSE stream
        String message = sender.getName() + " (" + senderDept + ") shared \"" + displayName
                + "\" from " + collectionName + " with you."
                + (cleanNote != null ? " Note: " + cleanNote : "");
        userNotificationService.notifyUser(
                recipient.getId(),
                sender.getId(),
                "DOCUMENT_SHARED",
                "File shared with you",
                message,
                "/documents/" + doc.getId(),
                doc.getId()
        );

        return toShareResponse(share, recipient, sender, doc, caller, now);
    }

    @Transactional(readOnly = true)
    public List<DocumentDtos.DocumentShareResponse> listShares(UUID documentId, AccessCaller caller) {
        Document doc = findAndAuthorize(documentId, caller);
        Instant now = Instant.now();
        List<DocumentShare> shares = documentShareRepository.findByDocumentIdOrderByCreatedAtDesc(doc.getId())
                .stream()
                .filter(s -> s.isActiveAt(now))
                .toList();
        if (shares.isEmpty()) {
            return List.of();
        }
        Map<UUID, User> users = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        return shares.stream()
                .map(s -> toShareResponse(
                        s,
                        users.get(s.getSharedWithUserId()),
                        users.get(s.getSharedByUserId()),
                        doc,
                        caller,
                        now))
                .toList();
    }

    @Transactional
    public void revokeShare(UUID documentId, UUID shareId, AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authenticated users can revoke shares");
        }
        Document doc = findAndAuthorize(documentId, caller);
        DocumentShare share = documentShareRepository.findById(shareId)
                .filter(s -> s.getDocumentId().equals(doc.getId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document share not found"));

        boolean canRevoke = caller.isSystemAdmin()
                || caller.userId().equals(share.getSharedByUserId())
                || (doc.getCollectionId() != null && accessPolicy.canManageCollection(caller, doc.getCollectionId()));
        if (!canRevoke) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the sender, collection manager, or administrator can revoke this share");
        }

        documentShareRepository.delete(share);
        auditService.record(
                caller.auditActor(),
                "DOCUMENT_SHARE_REVOKED",
                doc.getId(),
                "Revoked share " + shareId + " for user " + share.getSharedWithUserId());
    }

    private DocumentDtos.DocumentShareResponse toShareResponse(
            DocumentShare share,
            User recipient,
            User sender,
            Document doc,
            AccessCaller caller,
            Instant now) {
        boolean canRevoke = caller.isUser() && (caller.isSystemAdmin()
                || caller.userId().equals(share.getSharedByUserId())
                || (doc.getCollectionId() != null && accessPolicy.canManageCollection(caller, doc.getCollectionId())));
        return new DocumentDtos.DocumentShareResponse(
                share.getId(),
                share.getDocumentId(),
                share.getSharedWithUserId(),
                recipient != null ? recipient.getName() : "Unknown user",
                recipient != null ? recipient.getEmail() : "",
                recipient != null ? recipient.getDepartment() : null,
                share.getSharedByUserId(),
                sender != null ? sender.getName() : "Unknown user",
                sender != null ? sender.getDepartment() : null,
                share.getNote(),
                share.getExpiresAt(),
                share.isActiveAt(now),
                canRevoke,
                share.getCreatedAt()
        );
    }

    @Transactional
    public DocumentDtos.DocumentResponse updateDocument(
            UUID documentId,
            DocumentDtos.UpdateDocumentRequest request,
            AccessCaller caller) {
        Document doc = findAndAuthorize(documentId, caller);

        if (doc.getCollectionId() == null || !accessPolicy.canManageCollection(caller, doc.getCollectionId())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "MANAGE permission on this collection is required to edit or move documents");
        }

        if (request.title() != null && !request.title().isBlank()) {
            doc.setTitle(request.title().trim());
        }
        if (request.documentType() != null) {
            doc.setDocumentType(request.documentType().isBlank() ? null : request.documentType().trim());
        }
        if (request.externalReference() != null) {
            doc.setExternalReference(request.externalReference().isBlank() ? null : request.externalReference().trim());
        }

        boolean moved = false;
        String sourceColCode = null;
        String targetColCode = null;
        if (request.collectionCode() != null && !request.collectionCode().isBlank()) {
            DocumentCollection target = collectionRepository.findByCodeIgnoreCase(request.collectionCode().trim())
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Unknown collection code: " + request.collectionCode()));
            if (!target.getId().equals(doc.getCollectionId())) {
                // ACCESS.md Rule 7: Moving requires MANAGE on BOTH source and destination collections
                if (!accessPolicy.canMoveDocument(caller, doc.getCollectionId(), target.getId())) {
                    throw new ApiException(
                            HttpStatus.FORBIDDEN,
                            "Moving a document requires MANAGE permission on both the source and destination collections");
                }
                if (doc.getStatus() != DocumentStatus.ACCEPTED || doc.getStoredPath() == null) {
                    throw new ApiException(
                            HttpStatus.CONFLICT,
                            "Only accepted documents can be moved between collections");
                }
                sourceColCode = collectionRepository.findById(doc.getCollectionId())
                        .map(DocumentCollection::getCode)
                        .orElse(doc.getCollectionId().toString());
                targetColCode = target.getCode();
                String movedPath = fileStorage.moveCleanObject(doc.getStoredPath(), target.getCode(), doc.getId());
                doc.setStoredPath(movedPath);
                doc.setCollectionId(target.getId());
                moved = true;
            }
        }

        doc = documentRepository.save(doc);
        if (moved) {
            auditService.record(
                    caller.auditActor(),
                    "DOCUMENT_MOVED",
                    doc.getId(),
                    "Moved " + doc.getReferenceCode() + " from " + sourceColCode + " to " + targetColCode);
        } else {
            auditService.record(
                    caller.auditActor(),
                    "DOCUMENT_UPDATED",
                    doc.getId(),
                    "Updated metadata for " + doc.getReferenceCode());
        }

        return toSingleResponse(doc, false);
    }

    @Transactional
    public void deleteDocument(UUID documentId, AccessCaller caller) {
        Document doc = findAndAuthorize(documentId, caller);
        if (doc.getCollectionId() == null || !accessPolicy.canManageCollection(caller, doc.getCollectionId())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "MANAGE permission on this collection is required to delete documents");
        }

        String storedPath = doc.getStoredPath();
        String ref = doc.getReferenceCode();
        String fileName = doc.getOriginalFileName();

        documentRepository.delete(doc);
        if (storedPath != null && !storedPath.isBlank()) {
            fileStorage.deleteIfExists(storedPath);
        }

        auditService.record(
                caller.auditActor(),
                "DOCUMENT_DELETED",
                documentId,
                "Deleted " + ref + " (" + fileName + ")");
    }

    private DocumentCollection resolveTargetCollection(AccessCaller caller, String collectionCode, UUID collectionId) {
        if (collectionId != null) {
            return collectionRepository.findById(collectionId)
                    .orElseThrow(
                            () -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown collection ID: " + collectionId));
        }
        if (collectionCode != null && !collectionCode.isBlank()) {
            return collectionRepository.findByCodeIgnoreCase(collectionCode.trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST,
                            "Unknown collection code: " + collectionCode));
        }
        return accessPolicy.resolveDefaultSubmitCollection(caller)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN,
                        "You do not have SUBMIT permission on any collection. Request a grant or specify a permitted collection."));
    }

    private UUID resolveSubjectUserId(
            AccessCaller caller,
            DocumentCollection targetCollection,
            UUID subjectUserId,
            String subjectUserEmail) {
        if (subjectUserId == null && (subjectUserEmail == null || subjectUserEmail.isBlank())) {
            return null;
        }
        if (!accessPolicy.canSetSubjectUser(caller, targetCollection.getId())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Only collection MANAGE holders or an API client with SUBMIT may assign a subject user");
        }
        if (subjectUserId != null) {
            User subject = userRepository.findById(subjectUserId)
                    .orElseThrow(
                            () -> new ApiException(HttpStatus.BAD_REQUEST, "Subject user not found: " + subjectUserId));
            return subject.getId();
        }
        User subject = userRepository.findByEmailIgnoreCase(subjectUserEmail.trim())
                .orElseThrow(
                        () -> new ApiException(HttpStatus.BAD_REQUEST, "Subject user not found: " + subjectUserEmail));
        return subject.getId();
    }

    private UUID resolveOptionalCollectionFilter(String collectionFilter) {
        if (collectionFilter == null || collectionFilter.isBlank()) {
            return null;
        }
        String trimmed = collectionFilter.trim();
        try {
            return UUID.fromString(trimmed);
        } catch (IllegalArgumentException ignored) {
            return collectionRepository.findByCodeIgnoreCase(trimmed)
                    .map(DocumentCollection::getId)
                    .orElse(null);
        }
    }

    private void applyClamAvScan(Document doc, String quarantinePath, String actorLabel, boolean isRescan) {
        ScanResult scanResult;
        try (InputStream scanStream = fileStorage.openStream(quarantinePath)) {
            scanResult = virusScanner.scan(scanStream);
        } catch (IOException ex) {
            doc.setStatus(DocumentStatus.PENDING_SCAN);
            doc.setScanStatus(ScanStatus.SCANNER_UNAVAILABLE);
            doc.setScanDetails("Could not open quarantined file for scan: " + ex.getMessage());
            auditService.record(actorLabel, "DOCUMENT_QUARANTINED_PENDING_SCAN", doc.getId(), doc.getScanDetails());
            publishLifecycle(doc, "DOCUMENT_PENDING_SCAN");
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
                    actorLabel,
                    isRescan ? "DOCUMENT_RESCAN_ACCEPTED" : "DOCUMENT_ACCEPTED",
                    doc.getId(),
                    "ClamAV scan clean for " + doc.getOriginalFileName());
        } else if (scanResult.outcome() == ScanOutcome.INFECTED) {
            fileStorage.deleteIfExists(quarantinePath);
            doc.setStoredPath(null);
            doc.setStatus(DocumentStatus.REJECTED);
            doc.setScanStatus(ScanStatus.INFECTED);
            doc.setScanDetails(scanResult.message());
            doc.setExtractionMethod(null);
            auditService.record(
                    actorLabel,
                    "DOCUMENT_REJECTED_MALWARE",
                    doc.getId(),
                    scanResult.message());
        } else {
            doc.setStatus(DocumentStatus.PENDING_SCAN);
            doc.setScanStatus(ScanStatus.SCANNER_UNAVAILABLE);
            doc.setScanDetails(scanResult.message());
            auditService.record(
                    actorLabel,
                    "DOCUMENT_QUARANTINED_PENDING_SCAN",
                    doc.getId(),
                    scanResult.message());
        }
        String event = switch (doc.getStatus()) {
            case ACCEPTED -> isRescan ? "DOCUMENT_RESCAN_ACCEPTED" : "DOCUMENT_ACCEPTED";
            case REJECTED -> "DOCUMENT_REJECTED";
            default -> "DOCUMENT_PENDING_SCAN";
        };
        publishLifecycle(doc, event);
    }

    private void publishLifecycle(Document doc, String event) {
        String collectionCode = doc.getCollectionId() == null ? "UNKNOWN"
                : collectionRepository.findById(doc.getCollectionId()).map(DocumentCollection::getCode).orElse("UNKNOWN");
        try {
            notificationService.publishLifecycle(doc, collectionCode, event);
        } catch (RuntimeException ex) {
            // Notification delivery is best effort and must never roll back a document transition.
        }
    }

    private void extractAcceptedDocument(Document doc) {
        try {
            String mimeType = doc.getMimeType();
            String text;
            ExtractionMethod method;
            if ("image/png".equalsIgnoreCase(mimeType) || "image/jpeg".equalsIgnoreCase(mimeType)) {
                try (InputStream content = fileStorage.openStream(doc.getStoredPath())) {
                    text = ocrExtractor.extractText(content, mimeType);
                }
                method = ExtractionMethod.TESSERACT_OCR;
            } else if ("application/pdf".equalsIgnoreCase(mimeType)) {
                try (InputStream tikaContent = fileStorage.openStream(doc.getStoredPath())) {
                    text = textExtractor.extract(tikaContent, mimeType);
                } catch (RuntimeException | IOException tikaFailure) {
                    text = null;
                }
                if (text == null || text.trim().length() < 20) {
                    try (InputStream ocrContent = fileStorage.openStream(doc.getStoredPath())) {
                        text = ocrExtractor.extractText(ocrContent, mimeType);
                    }
                    method = ExtractionMethod.TESSERACT_OCR;
                } else {
                    method = ExtractionMethod.TIKA;
                }
            } else {
                try (InputStream content = fileStorage.openStream(doc.getStoredPath())) {
                    text = textExtractor.extract(content, mimeType);
                }
                method = ExtractionMethod.TIKA;
            }
            doc.setExtractedText(text == null ? "" : text.trim());
            doc.setExtractionMethod(method);
        } catch (RuntimeException | IOException extractionFailure) {
            doc.setExtractedText(null);
            doc.setExtractionMethod(ExtractionMethod.PENDING);
        }
    }

    private Document findAndAuthorize(UUID id, AccessCaller caller) {
        Document doc = documentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));
        if (!accessPolicy.canReadDocument(caller, doc)) {
            // ACCESS.md Rule 5: Unauthorized IDs always return 404.
            throw new ApiException(HttpStatus.NOT_FOUND, "Document not found");
        }
        return doc;
    }

    @Transactional(readOnly = true)
    public List<DocumentDtos.DocumentResponse> listPendingExtraction(AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can inspect pending extractions");
        }
        List<Document> docs = documentRepository.findByStatusAndExtractionMethodOrderByCreatedAtDesc(
                DocumentStatus.ACCEPTED,
                ExtractionMethod.PENDING
        );
        Map<UUID, User> owners = resolveOwners(docs);
        Map<UUID, ApiClient> clients = resolveClients(docs);
        Map<UUID, DocumentCollection> collections = resolveCollections(docs);
        Map<UUID, Long> linkCounts = resolveLinkCounts(docs);
        return docs.stream()
                .map(doc -> toResponse(
                        doc,
                        doc.getOwnerUserId() != null ? owners.get(doc.getOwnerUserId()) : null,
                        doc.getApiClientId() != null && clients.containsKey(doc.getApiClientId())
                                ? clients.get(doc.getApiClientId()).getName()
                                : null,
                        doc.getCollectionId() != null ? collections.get(doc.getCollectionId()) : null,
                        !accessPolicy.canReadDocument(caller, doc),
                        linkCounts.getOrDefault(doc.getId(), 0L)))
                .toList();
    }

    @Transactional
    public HealthDtos.BatchRetryResponse retryPendingScans(AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can batch retry scans");
        }
        List<Document> pending = documentRepository.findByStatusOrderByCreatedAtDesc(DocumentStatus.PENDING_SCAN);
        int limit = Math.min(pending.size(), 50);
        int succeeded = 0;
        int failed = 0;
        for (int i = 0; i < limit; i++) {
            Document doc = pending.get(i);
            try {
                DocumentDtos.DocumentResponse result = rescanDocument(doc.getId(), caller);
                if (result.status() != DocumentStatus.PENDING_SCAN) {
                    succeeded++;
                } else {
                    failed++;
                }
            } catch (RuntimeException ex) {
                failed++;
            }
        }
        return new HealthDtos.BatchRetryResponse(limit, succeeded, failed);
    }

    @Transactional
    public HealthDtos.BatchRetryResponse retryPendingExtractions(AccessCaller caller) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can batch retry extractions");
        }
        List<Document> pending = documentRepository.findByStatusAndExtractionMethodOrderByCreatedAtDesc(
                DocumentStatus.ACCEPTED,
                ExtractionMethod.PENDING
        );
        int limit = Math.min(pending.size(), 50);
        int succeeded = 0;
        int failed = 0;
        for (int i = 0; i < limit; i++) {
            Document doc = pending.get(i);
            try {
                DocumentDtos.DocumentResponse result = retryExtraction(doc.getId(), caller);
                if (result.extractionMethod() != ExtractionMethod.PENDING) {
                    succeeded++;
                } else {
                    failed++;
                }
            } catch (RuntimeException ex) {
                failed++;
            }
        }
        return new HealthDtos.BatchRetryResponse(limit, succeeded, failed);
    }

    private DocumentDtos.DocumentResponse toSingleResponse(Document doc, boolean redactText) {
        User owner = doc.getOwnerUserId() != null ? userRepository.findById(doc.getOwnerUserId()).orElse(null) : null;
        String clientName = doc.getApiClientId() != null
                ? apiClientRepository.findById(doc.getApiClientId()).map(ApiClient::getName).orElse(null)
                : null;
        DocumentCollection col = doc.getCollectionId() != null
                ? collectionRepository.findById(doc.getCollectionId()).orElse(null)
                : null;
        long linkCount = documentLinkRepository.findByDocumentIdOrderByCreatedAtDesc(doc.getId()).size();
        NotificationDelivery latestNtfy = notificationDeliveryRepository
                .findTop1ByDocumentIdAndChannelOrderByCreatedAtDesc(doc.getId(), DeliveryChannel.NTFY)
                .orElse(null);
        String displayOwnerName = owner != null
                ? owner.getName()
                : (clientName != null ? "System: " + clientName : "Unknown");
        String displayOwnerDept = owner != null ? owner.getDepartment() : null;
        return DocumentDtos.DocumentResponse.from(
                doc,
                displayOwnerName,
                displayOwnerDept,
                clientName,
                col != null ? col.getCode() : null,
                col != null ? col.getName() : null,
                redactText,
                linkCount,
                latestNtfy != null ? latestNtfy.getStatus().name() : null,
                latestNtfy != null ? latestNtfy.getCreatedAt() : null);
    }

    private DocumentDtos.DocumentResponse toResponse(
            Document doc,
            User owner,
            String apiClientName,
            DocumentCollection collection,
            boolean redactText,
            long linkCount) {
        String displayOwnerName = owner != null
                ? owner.getName()
                : (apiClientName != null ? "System: " + apiClientName : "Unknown");
        String displayOwnerDept = owner != null ? owner.getDepartment() : null;
        return DocumentDtos.DocumentResponse.from(
                doc,
                displayOwnerName,
                displayOwnerDept,
                apiClientName,
                collection != null ? collection.getCode() : null,
                collection != null ? collection.getName() : null,
                redactText,
                linkCount);
    }

    private Map<UUID, Long> resolveLinkCounts(List<Document> docs) {
        List<UUID> ids = docs.stream().map(Document::getId).toList();
        if (ids.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : documentLinkRepository.countByDocumentIds(ids)) {
            counts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return counts;
    }

    private Map<UUID, User> resolveOwners(List<Document> docs) {
        List<UUID> ownerIds = docs.stream()
                .map(Document::getOwnerUserId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (ownerIds.isEmpty()) {
            return Collections.emptyMap();
        }
        return userRepository.findAllById(ownerIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
    }

    private Map<UUID, ApiClient> resolveClients(List<Document> docs) {
        List<UUID> clientIds = docs.stream()
                .map(Document::getApiClientId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (clientIds.isEmpty()) {
            return Collections.emptyMap();
        }
        return apiClientRepository.findAllById(clientIds).stream()
                .collect(Collectors.toMap(ApiClient::getId, c -> c));
    }

    private Map<UUID, DocumentCollection> resolveCollections(List<Document> docs) {
        List<UUID> colIds = docs.stream()
                .map(Document::getCollectionId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (colIds.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<UUID, DocumentCollection> result = new HashMap<>();
        for (DocumentCollection c : collectionRepository.findAllById(colIds)) {
            result.put(c.getId(), c);
        }
        return result;
    }

    private String generateReferenceCode() {
        String token = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase(Locale.ROOT);
        return "SDSS-" + Year.now().getValue() + "-" + token;
    }

    private String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
