package com.sdss.system;

import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@Tag(name = "Developer Portal", description = "Public developer application form, multi-system developer self-service portal, and admin developer account offboarding")
public class DeveloperPortalController {

    private final SystemOnboardingService onboardingService;

    public DeveloperPortalController(SystemOnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @GetMapping("/developers/options")
    @Operation(summary = "Public: list available company departments and non-sandbox collections for the /developers application form")
    public SystemDtos.DeveloperPublicOptions getPublicOptions() {
        return onboardingService.getPublicDeveloperOptions();
    }

    @PostMapping("/developers/apply")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Public: apply for a Developer Portal account and initial system API access (rate-limited)")
    public SystemDtos.DeveloperApplicationResponse applyAsDeveloper(
            @Valid @RequestBody SystemDtos.DeveloperApplicationRequest request,
            HttpServletRequest servletRequest
    ) {
        return onboardingService.applyAsDeveloper(request, resolveClientIp(servletRequest));
    }

    // --- Developer Portal self-service (ROLE_DEVELOPER only, strictly scoped to own systems) ---

    @GetMapping("/developer/clients")
    @Operation(summary = "Developer Portal: list API clients and active keys owned by the signed-in developer")
    public List<SystemDtos.ApiClientSummary> listMyClients(Authentication authentication) {
        return onboardingService.listMyDeveloperClients(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/developer/clients/{id}/rotate")
    @Operation(summary = "Developer Portal: rotate one of the signed-in developer's own API keys")
    public SystemDtos.IssuedApiKeyResponse rotateMyClientKey(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) SystemDtos.RotateKeyRequest request,
            Authentication authentication
    ) {
        return onboardingService.rotateMyDeveloperClientKey(id, request, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/developer/clients/{id}/revoke")
    @Operation(summary = "Developer Portal: revoke one of the signed-in developer's own API keys")
    public SystemDtos.ApiClientSummary revokeMyClient(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return onboardingService.revokeMyDeveloperClient(id, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/developer/registrations")
    @Operation(summary = "Developer Portal: list system registration applications filed by the signed-in developer")
    public List<SystemDtos.RegistrationSummary> listMyRegistrations(Authentication authentication) {
        return onboardingService.listMyDeveloperRegistrations(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/developer/registrations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Developer Portal: apply for an additional system integration under the signed-in developer account")
    public SystemDtos.RegistrationSummary registerAdditionalSystem(
            @Valid @RequestBody SystemDtos.DeveloperRegisterAdditionalSystemRequest request,
            Authentication authentication
    ) {
        return onboardingService.createDeveloperAdditionalSystem(request, AccessCaller.fromAuthentication(authentication));
    }

    // --- Admin Developer Account Governance ---

    @GetMapping("/developers")
    @Operation(summary = "Admin only: list all registered developer portal accounts and their system counts")
    public List<SystemDtos.DeveloperAccountSummary> listDeveloperAccounts(Authentication authentication) {
        return onboardingService.listDeveloperAccounts(AccessCaller.fromAuthentication(authentication));
    }

    @DeleteMapping("/developers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Admin only: delete a developer account and immediately revoke all their API keys and grants")
    public void deleteDeveloperAccount(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        onboardingService.deleteDeveloperAccount(id, AccessCaller.fromAuthentication(authentication));
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
