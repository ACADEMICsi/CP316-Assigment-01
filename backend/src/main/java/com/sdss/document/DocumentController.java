package com.sdss.document;

import com.sdss.common.security.JwtPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@Tag(name = "Documents", description = "Secure upload, quarantine isolation, ClamAV scanning, and verified retrieval")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Upload a document (PDF, DOCX, TXT, PNG, JPG/JPEG; max 10 MB) for quarantine and ClamAV scan")
    public DocumentDtos.DocumentResponse submitDocument(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return documentService.submitDocument(file, actor);
    }

    @GetMapping
    @Operation(summary = "List documents (Staff see own uploads; Admin sees all)")
    public List<DocumentDtos.DocumentResponse> listDocuments(
            @AuthenticationPrincipal JwtPrincipal actor,
            @RequestParam(value = "q", required = false) String query,
            @RequestParam(value = "status", required = false) DocumentStatus status
    ) {
        return documentService.listDocuments(actor, query, status);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get document metadata and scan status by ID")
    public DocumentDtos.DocumentResponse getDocument(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return documentService.getDocument(id, actor);
    }

    @GetMapping("/{id}/file")
    @Operation(summary = "Download verified ACCEPTED document file")
    public ResponseEntity<Resource> downloadDocument(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        DocumentDtos.DocumentDownloadPayload payload = documentService.downloadDocument(id, actor);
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
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Retry ClamAV scan for a PENDING_SCAN quarantined document (Admin only)")
    public DocumentDtos.DocumentResponse rescanDocument(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return documentService.rescanDocument(id, actor);
    }

    @PostMapping("/{id}/extract")
    @Operation(summary = "Retry text extraction for an accepted document")
    public DocumentDtos.DocumentResponse retryExtraction(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal actor
    ) {
        return documentService.retryExtraction(id, actor);
    }
}
