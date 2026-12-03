package com.sdss.user;

import com.sdss.common.security.JwtPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/access-requests")
@PreAuthorize("hasRole('ADMIN')")
public class AccessRequestController {

    private final UserAdminService userAdminService;

    public AccessRequestController(UserAdminService userAdminService) {
        this.userAdminService = userAdminService;
    }

    @GetMapping
    public ResponseEntity<List<AuthDtos.UserSummary>> list(
            @RequestParam(name = "status", required = false) UserStatus status
    ) {
        return ResponseEntity.ok(userAdminService.listAccessRequests(status));
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<AuthDtos.ActionLinkResponse> approve(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal admin
    ) {
        return ResponseEntity.ok(userAdminService.approveAccessRequest(id, admin.email()));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<AuthDtos.UserSummary> reject(
            @PathVariable UUID id,
            @AuthenticationPrincipal JwtPrincipal admin
    ) {
        return ResponseEntity.ok(userAdminService.rejectAccessRequest(id, admin.email()));
    }
}
