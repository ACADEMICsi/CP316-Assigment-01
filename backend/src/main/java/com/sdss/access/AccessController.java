package com.sdss.access;

import com.sdss.common.security.AccessCaller;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Access Control", description = "Collections, department/custom groups, and deny-by-default S/R/M grants")
public class AccessController {

    private final AccessAdminService accessAdminService;

    public AccessController(AccessAdminService accessAdminService) {
        this.accessAdminService = accessAdminService;
    }

    @GetMapping("/collections")
    @Operation(summary = "List all document collections with caller's effective permissions")
    public List<AccessDtos.CollectionSummary> listCollections(Authentication authentication) {
        return accessAdminService.listCollections(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/collections")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new document collection (Admin only)")
    public AccessDtos.CollectionSummary createCollection(
            @Valid @RequestBody AccessDtos.CreateCollectionRequest request,
            Authentication authentication
    ) {
        return accessAdminService.createCollection(request, AccessCaller.fromAuthentication(authentication));
    }

    @PatchMapping("/collections/{id}")
    @Operation(summary = "Update collection metadata or subject_can_view setting (Admin or collection MANAGE holder)")
    public AccessDtos.CollectionSummary updateCollection(
            @PathVariable UUID id,
            @Valid @RequestBody AccessDtos.UpdateCollectionRequest request,
            Authentication authentication
    ) {
        return accessAdminService.updateCollection(id, request, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/groups")
    @Operation(summary = "List access groups and their automatic/explicit members")
    public List<AccessDtos.GroupSummary> listGroups(Authentication authentication) {
        return accessAdminService.listGroups(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/groups")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a custom access group (Admin only)")
    public AccessDtos.GroupSummary createGroup(
            @Valid @RequestBody AccessDtos.CreateGroupRequest request,
            Authentication authentication
    ) {
        return accessAdminService.createGroup(request, AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/groups/{id}/members")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Add a user to an access group (Admin only)")
    public void addGroupMember(
            @PathVariable UUID id,
            @Valid @RequestBody AccessDtos.AddGroupMemberRequest request,
            Authentication authentication
    ) {
        accessAdminService.addGroupMember(id, request.userId(), AccessCaller.fromAuthentication(authentication));
    }

    @DeleteMapping("/groups/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a user from an access group (Admin only)")
    public void removeGroupMember(
            @PathVariable UUID id,
            @PathVariable UUID userId,
            Authentication authentication
    ) {
        accessAdminService.removeGroupMember(id, userId, AccessCaller.fromAuthentication(authentication));
    }

    @GetMapping("/grants")
    @Operation(summary = "List access grants (Admin sees all; collection MANAGE holders see managed collections)")
    public List<AccessDtos.GrantSummary> listGrants(
            @RequestParam(value = "collectionId", required = false) UUID collectionId,
            @RequestParam(value = "principalType", required = false) PrincipalType principalType,
            Authentication authentication
    ) {
        return accessAdminService.listGrants(AccessCaller.fromAuthentication(authentication), collectionId, principalType);
    }

    @GetMapping("/grants/me")
    @Operation(summary = "Inspect the current caller's effective permissions (works for both JWT users and X-API-Key systems)")
    public AccessDtos.EffectiveAccessResponse getMyEffectiveAccess(Authentication authentication) {
        return accessAdminService.getMyEffectiveAccess(AccessCaller.fromAuthentication(authentication));
    }

    @PostMapping("/grants")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Grant SUBMIT, READ, or MANAGE on a collection to a USER, GROUP, or API_CLIENT (Admin self-grants are audited)")
    public AccessDtos.GrantSummary createGrant(
            @Valid @RequestBody AccessDtos.CreateGrantRequest request,
            Authentication authentication
    ) {
        return accessAdminService.createGrant(request, AccessCaller.fromAuthentication(authentication));
    }

    @DeleteMapping("/grants/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoke an access grant")
    public void revokeGrant(@PathVariable UUID id, Authentication authentication) {
        accessAdminService.revokeGrant(id, AccessCaller.fromAuthentication(authentication));
    }
}
