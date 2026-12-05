package com.sdss.document;

import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/documents")
@Tag(name = "Documents", description = "Secure upload, quarantine isolation, ClamAV scanning, text extraction API, and verified retrieval (Bearer JWT or X-API-Key)")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Upload a document (PDF, DOCX, TXT, PNG, JPG/JPEG; max 10 MB) for ClamAV scanning and text extraction. Works with Bearer JWT or X-API-Key (+ optional X-On-Behalf-Of).")
    public DocumentDtos.DocumentResponse submitDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "collectionCode", required = false) String collectionCode,
            @RequestParam(value = "collectionId", required = false) UUID collectionId,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "documentType", required = false) String documentType,
            @RequestParam(value = "externalReference", required = false) String externalReference,
            @RequestParam(value = "subjectUserId", required = false) UUID subjectUserId,
            @RequestParam(value = "subjectUserEmail", required = false) String subjectUserEmail,
            Authentication authentication
    ) {
        return documentService.submitDocument(
                file,
                AccessCaller.fromAuthentication(authentication),
                collectionCode,
                collectionId,
                title,
                documentType,
                externalReference,
                subjectUserId,
                subjectUserEmail
        );
    }

    @GetMapping
    @Operation(summary = "Search and list documents permitted by AccessPolicy (SQL-enforced; supports Bearer JWT and X-API-Key + X-On-Behalf-Of)")
    public List<DocumentDtos.DocumentResponse> listDocuments(
            Authentication authentication,
            @RequestParam(value = "q", required = false) String query,
            @RequestParam(value = "status", required = false) DocumentStatus status,
            @RequestParam(value = "collection", required = false) String collection,
            @RequestParam(value = "externalReference", required = false) String externalReference
    ) {
        return documentService.listDocuments(
                AccessCaller.fromAuthentication(authentication),
                query,
                status,
                collection,
                externalReference
        );
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get document metadata, scan status, and extracted text by ID (returns 404 if caller lacks access)")
    public DocumentDtos.DocumentResponse getDocument(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return documentService.getDocument(id, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/{id}/text")
    @Operation(summary = "Developer endpoint: retrieve extracted text and extraction status for a permitted document (returns 404 if unauthorized)")
    public DocumentDtos.ExtractedTextResponse getExtractedText(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return documentService.getExtractedText(id, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/{id}/file")
    @Operation(summary = "Download verified ACCEPTED document file (returns 404 if unauthorized, 409 if not ACCEPTED)")
    public ResponseEntity<Resource> downloadDocument(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        DocumentDtos.DocumentDownloadPayload payload = documentService.downloadDocument(id, AccessCaller.fromAuthentication(authentication));
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(payload.originalFileName(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(MediaType.parseMediaType(payload.mimeType()))
                .contentLength(payload.sizeBytes())
                .body(payload.resource());
    }

    @PostMapping("/{id}/rescan")
    @Operation(summary = "Retry ClamAV scan for a PENDING_SCAN quarantined document (Admin or collection MANAGE holder; text redacted if caller lacks read grant)")
    public DocumentDtos.DocumentResponse rescanDocument(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return documentService.rescanDocument(id, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/{id}/extract")
    @Operation(summary = "Retry text extraction for an accepted document")
    public DocumentDtos.DocumentResponse retryExtraction(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return documentService.retryExtraction(id, AccessCaller.fromAuthentication(authentication));
    }
}
