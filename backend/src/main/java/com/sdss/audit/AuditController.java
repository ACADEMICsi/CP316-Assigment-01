package com.sdss.audit;

import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/audit-logs")
@Tag(name = "Audit Logs", description = "System administrator audit trail (UC-D)")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {
        this.auditService = auditService;
    }

    @GetMapping
    @Operation(summary = "Admin: query recent audit log entries with optional action, actor, document, and text filters")
    public List<AuditLogResponse> listAuditLogs(
            @RequestParam(value = "action", required = false) String action,
            @RequestParam(value = "actor", required = false) String actor,
            @RequestParam(value = "documentId", required = false) UUID documentId,
            @RequestParam(value = "q", required = false) String query,
            @RequestParam(value = "limit", defaultValue = "100") int limit,
            Authentication authentication
    ) {
        requireAdmin(authentication);
        return auditService.search(action, actor, documentId, query, limit);
    }

    @GetMapping("/actions")
    @Operation(summary = "Admin: list distinct recorded audit actions")
    public List<String> listAuditActions(Authentication authentication) {
        requireAdmin(authentication);
        return auditService.listActions();
    }

    private void requireAdmin(Authentication authentication) {
        if (!AccessCaller.fromAuthentication(authentication).isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only system administrators can view audit logs");
        }
    }
}
