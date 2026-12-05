package com.sdss.system;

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
@RequestMapping("/api/v1")
@Tag(name = "Systems & API Keys", description = "Onboard external developer systems, approve per-collection permissions, and manage expiring API keys")
public class SystemOnboardingController {

    private final SystemOnboardingService onboardingService;

    public SystemOnboardingController(SystemOnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @PostMapping("/system-registrations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "File a new external system registration requesting collection permissions")
    public SystemDtos.RegistrationSummary createRegistration(
            @Valid @RequestBody SystemDtos.CreateRegistrationRequest request,
            Authentication authentication
    ) {
        return onboardingService.createRegistration(request, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/system-registrations")
    @Operation(summary = "List system registrations (Admin sees all; collection MANAGE holders see registrations requesting their collections; staff see own)")
    public List<SystemDtos.RegistrationSummary> listRegistrations(Authentication authentication) {
        return onboardingService.listRegistrations(AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/system-registrations/{id}")
    @Operation(summary = "Get a single system registration with per-collection approval status")
    public SystemDtos.RegistrationSummary getRegistration(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return onboardingService.getRegistration(id, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/system-registrations/{id}/approve")
    @Operation(summary = "Approve or reject requested collection permissions (collection owner with MANAGE on each collection)")
    public SystemDtos.RegistrationSummary decideRegistration(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) SystemDtos.ApproveRegistrationRequest request,
            Authentication authentication
    ) {
        return onboardingService.decideRegistration(id, request, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/system-registrations/{id}/activate")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Activate an approved system registration and issue a one-time expiring API key (Admin only)")
    public SystemDtos.IssuedApiKeyResponse activateRegistration(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) SystemDtos.ActivateRegistrationRequest request,
            Authentication authentication
    ) {
        return onboardingService.activateRegistration(id, request, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/api-clients")
    @Operation(summary = "List registered external API clients and their active collection grants (Admin only)")
    public List<SystemDtos.ApiClientSummary> listApiClients(Authentication authentication) {
        return onboardingService.listApiClients(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/api-clients/{id}/rotate")
    @Operation(summary = "Rotate an API client's key immediately and return the new key once (Admin only)")
    public SystemDtos.IssuedApiKeyResponse rotateApiKey(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) SystemDtos.RotateKeyRequest request,
            Authentication authentication
    ) {
        return onboardingService.rotateApiKey(id, request, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/api-clients/{id}/revoke")
    @Operation(summary = "Revoke an API client key immediately so all calls return 401 (Admin only)")
    public SystemDtos.ApiClientSummary revokeApiClient(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return onboardingService.revokeApiClient(id, AccessCaller.fromAuthentication(authentication));
    }
}
