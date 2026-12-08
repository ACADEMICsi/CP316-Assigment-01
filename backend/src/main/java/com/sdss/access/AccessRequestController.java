package com.sdss.access;

import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/access-requests")
@Tag(name = "Access Requests", description = "Department Head cross-department collection access requests and approval workflow")
public class AccessRequestController {

    private final AccessRequestService accessRequestService;

    public AccessRequestController(AccessRequestService accessRequestService) {
        this.accessRequestService = accessRequestService;
    }

    @GetMapping
    @Operation(summary = "List incoming and outgoing collection access requests (Department Heads and Admins only)")
    public List<AccessDtos.AccessRequestSummary> listRequests(Authentication authentication) {
        return accessRequestService.listRequests(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Submit a cross-department collection access request (Department Heads only)")
    public AccessDtos.AccessRequestSummary createRequest(
            @Valid @RequestBody AccessDtos.CreateAccessRequest request,
            Authentication authentication
    ) {
        return accessRequestService.createRequest(request, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/{id}/decision")
    @Operation(summary = "Approve or deny a pending access request (owning collection Department Head or Admin)")
    public AccessDtos.AccessRequestSummary decideRequest(
            @PathVariable UUID id,
            @Valid @RequestBody AccessDtos.DecideAccessRequest decision,
            Authentication authentication
    ) {
        return accessRequestService.decideRequest(id, decision, AccessCaller.fromAuthentication(authentication));
    }
}
