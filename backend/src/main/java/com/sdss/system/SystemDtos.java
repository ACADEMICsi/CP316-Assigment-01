package com.sdss.system;

import com.sdss.access.AccessPermission;
import com.sdss.user.UserStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class SystemDtos {

    private SystemDtos() {
    }

    public record RequestedGrantInput(
            @NotBlank String collectionCode,
            @NotNull AccessPermission permission
    ) {
    }

    public record CreateRegistrationRequest(
            @NotBlank @Size(max = 120) String systemName,
            @NotBlank @Size(max = 40) String owningDepartmentCode,
            @NotBlank @Size(max = 120) String responsiblePersonName,
            @NotBlank @Email @Size(max = 255) String responsiblePersonEmail,
            @NotBlank @Size(max = 2000) String purpose,
            @Size(max = 512) @Pattern(regexp = "(?i)^https?://[^\\s]+$", message = "Webhook URL must start with http:// or https://") String webhookUrl,
            @Valid List<RequestedGrantInput> requestedGrants
    ) {
    }

    public record DeveloperApplicationRequest(
            @NotBlank @Size(max = 120) String developerName,
            @NotBlank @Email @Size(max = 255) String email,
            @Size(max = 150) String organizationName,
            @NotBlank @Size(max = 120) String systemName,
            @NotBlank @Size(max = 40) String owningDepartmentCode,
            @NotBlank @Size(max = 2000) String purpose,
            @Size(max = 512) @Pattern(regexp = "(?i)^https?://[^\\s]+$", message = "Webhook URL must start with http:// or https://") String webhookUrl,
            @Valid List<RequestedGrantInput> requestedGrants
    ) {
    }

    public record DeveloperApplicationResponse(
            UUID registrationId,
            String systemName,
            String developerEmail,
            SystemRegistrationStatus status,
            String message
    ) {
    }

    public record DeveloperRegisterAdditionalSystemRequest(
            @NotBlank @Size(max = 120) String systemName,
            @NotBlank @Size(max = 40) String owningDepartmentCode,
            @NotBlank @Size(max = 2000) String purpose,
            @Size(max = 512) @Pattern(regexp = "(?i)^https?://[^\\s]+$", message = "Webhook URL must start with http:// or https://") String webhookUrl,
            @Valid List<RequestedGrantInput> requestedGrants
    ) {
    }

    public record PublicOption(
            String code,
            String name,
            String description
    ) {
    }

    public record DeveloperPublicOptions(
            List<PublicOption> departments,
            List<PublicOption> collections
    ) {
    }

    public record GrantDecisionInput(
            @NotNull UUID requestGrantId,
            @NotNull GrantDecisionStatus decision,
            @Size(max = 500) String note
    ) {
    }

    public record ApproveRegistrationRequest(
            @Valid List<GrantDecisionInput> decisions
    ) {
    }

    public record ActivateRegistrationRequest(
            @Min(1) @Max(365) Integer expiresInDays,
            Boolean includeSandbox
    ) {
    }

    public record RotateKeyRequest(
            @Min(1) @Max(365) Integer expiresInDays
    ) {
    }

    public record RegistrationGrantSummary(
            UUID id,
            UUID collectionId,
            String collectionCode,
            String collectionName,
            AccessPermission permission,
            GrantDecisionStatus decision,
            UUID decidedByUserId,
            String decidedByName,
            String decisionNote,
            Instant decidedAt,
            boolean callerCanDecide
    ) {
    }

    public record RegistrationSummary(
            UUID id,
            String systemName,
            UUID owningDepartmentId,
            String owningDepartmentCode,
            String owningDepartmentName,
            String responsiblePersonName,
            String responsiblePersonEmail,
            String purpose,
            String webhookUrl,
            UUID requestedByUserId,
            UUID developerUserId,
            String requestedByName,
            SystemRegistrationStatus status,
            List<RegistrationGrantSummary> grants,
            boolean callerCanActivate,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record ClientGrantSummary(
            UUID grantId,
            UUID collectionId,
            String collectionCode,
            String collectionName,
            boolean sandbox,
            AccessPermission permission,
            Instant expiresAt
    ) {
    }

    public record ApiClientSummary(
            UUID id,
            UUID registrationId,
            UUID developerUserId,
            String name,
            UUID owningDepartmentId,
            String owningDepartmentCode,
            String owningDepartmentName,
            String responsiblePersonName,
            String responsiblePersonEmail,
            String purpose,
            String webhookUrl,
            String keyPrefix,
            ApiClientStatus status,
            Instant expiresAt,
            boolean expired,
            Instant lastUsedAt,
            Instant createdAt,
            Instant revokedAt,
            List<ClientGrantSummary> grants
    ) {
    }

    public record IssuedApiKeyResponse(
            ApiClientSummary client,
            String apiKey,
            String webhookSecret,
            String notice,
            String developerSetupUrl,
            Boolean developerEmailSent,
            String developerEmailStatus
    ) {
    }

    public record DeveloperAccountSummary(
            UUID id,
            String name,
            String email,
            String organizationName,
            UserStatus status,
            long activeSystemsCount,
            long totalSystemsCount,
            Instant createdAt
    ) {
    }
}
