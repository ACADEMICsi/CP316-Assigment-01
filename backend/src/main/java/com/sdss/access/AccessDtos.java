package com.sdss.access;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class AccessDtos {

    private AccessDtos() {
    }

    public record CollectionSummary(
            UUID id,
            String code,
            String name,
            String description,
            UUID ownerDepartmentId,
            String ownerDepartmentCode,
            String ownerDepartmentName,
            boolean subjectCanView,
            boolean sandbox,
            List<AccessPermission> callerPermissions,
            Instant createdAt
    ) {
    }

    public record CreateCollectionRequest(
            @NotBlank @Size(max = 60) String code,
            @NotBlank @Size(max = 120) String name,
            @Size(max = 1000) String description,
            String ownerDepartmentCode,
            boolean subjectCanView
    ) {
    }

    public record UpdateCollectionRequest(
            @Size(max = 120) String name,
            @Size(max = 1000) String description,
            Boolean subjectCanView
    ) {
    }

    public record GroupMemberSummary(
            UUID userId,
            String name,
            String email,
            String department,
            String position,
            boolean automatic
    ) {
    }

    public record GroupSummary(
            UUID id,
            String code,
            String name,
            String description,
            UUID departmentId,
            String departmentCode,
            String departmentName,
            String defaultPosition,
            int memberCount,
            List<GroupMemberSummary> members,
            Instant createdAt
    ) {
    }

    public record CreateGroupRequest(
            @NotBlank @Size(max = 80) String code,
            @NotBlank @Size(max = 120) String name,
            @Size(max = 1000) String description,
            String departmentCode
    ) {
    }

    public record AddGroupMemberRequest(
            @NotNull UUID userId
    ) {
    }

    public record GrantSummary(
            UUID id,
            PrincipalType principalType,
            UUID principalId,
            String principalLabel,
            UUID collectionId,
            String collectionCode,
            String collectionName,
            AccessPermission permission,
            Instant expiresAt,
            boolean active,
            UUID grantedByUserId,
            String reason,
            Instant createdAt
    ) {
    }

    public record CreateGrantRequest(
            @NotNull PrincipalType principalType,
            @NotNull UUID principalId,
            @NotNull UUID collectionId,
            @NotNull AccessPermission permission,
            Instant expiresAt,
            @Size(max = 500) String reason
    ) {
    }

    public record EffectiveAccessEntry(
            UUID collectionId,
            String collectionCode,
            String collectionName,
            boolean sandbox,
            boolean subjectCanView,
            Set<AccessPermission> permissions
    ) {
    }

    public record EffectiveAccessResponse(
            String actor,
            boolean apiClient,
            String onBehalfOfEmail,
            List<EffectiveAccessEntry> collections
    ) {
    }

    public record CreateAccessRequest(
            @NotNull UUID collectionId,
            @NotNull AccessPermission permission,
            AccessRequestScope targetScope,
            @NotBlank @Size(max = 500) String reason,
            Instant expiresAt
    ) {
    }

    public record DecideAccessRequest(
            @NotNull AccessRequestStatus decision,
            @Size(max = 500) String decisionNote
    ) {
    }

    public record AccessRequestSummary(
            UUID id,
            UUID requesterUserId,
            String requesterName,
            String requesterEmail,
            String requesterDepartmentName,
            UUID collectionId,
            String collectionCode,
            String collectionName,
            String ownerDepartmentName,
            AccessPermission permission,
            AccessRequestScope targetScope,
            String reason,
            Instant expiresAt,
            AccessRequestStatus status,
            String decidedByName,
            String decisionNote,
            Instant decidedAt,
            Instant createdAt,
            String direction,
            boolean callerCanDecide
    ) {
    }
}
