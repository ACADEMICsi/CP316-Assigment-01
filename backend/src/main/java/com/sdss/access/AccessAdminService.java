package com.sdss.access;

import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import com.sdss.system.ApiClient;
import com.sdss.system.ApiClientRepository;
import com.sdss.user.Department;
import com.sdss.user.DepartmentRepository;
import com.sdss.user.User;
import com.sdss.user.UserPosition;
import com.sdss.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AccessAdminService {

    private final DocumentCollectionRepository collectionRepository;
    private final AccessGroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final AccessGrantRepository grantRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final ApiClientRepository apiClientRepository;
    private final AccessPolicy accessPolicy;
    private final AuditService auditService;

    public AccessAdminService(
            DocumentCollectionRepository collectionRepository,
            AccessGroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            AccessGrantRepository grantRepository,
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            ApiClientRepository apiClientRepository,
            AccessPolicy accessPolicy,
            AuditService auditService
    ) {
        this.collectionRepository = collectionRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.grantRepository = grantRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.apiClientRepository = apiClientRepository;
        this.accessPolicy = accessPolicy;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<AccessDtos.CollectionSummary> listCollections(AccessCaller caller) {
        Map<UUID, Department> depts = departmentRepository.findAll().stream()
                .collect(Collectors.toMap(Department::getId, d -> d));
        Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
        boolean isHead = caller.isUser() && userRepository.findById(caller.userId())
                .map(u -> u.getPosition() == UserPosition.HEAD)
                .orElse(false);
        boolean canSeeAll = caller.isSystemAdmin()
                || caller.isDeveloper()
                || isHead;

        return collectionRepository.findAllByOrderBySandboxAscNameAsc().stream()
                .filter(c -> canSeeAll || !effective.getOrDefault(c.getId(), Set.of()).isEmpty())
                .map(c -> {
                    Department ownerDept = c.getOwnerDepartmentId() != null ? depts.get(c.getOwnerDepartmentId()) : null;
                    List<AccessPermission> callerPerms = effective.getOrDefault(c.getId(), Set.of()).stream()
                            .sorted(Comparator.comparingInt(Enum::ordinal))
                            .toList();
                    return new AccessDtos.CollectionSummary(
                            c.getId(),
                            c.getCode(),
                            c.getName(),
                            c.getDescription(),
                            c.getOwnerDepartmentId(),
                            ownerDept != null ? ownerDept.getCode() : null,
                            ownerDept != null ? ownerDept.getName() : null,
                            c.isSubjectCanView(),
                            c.isSandbox(),
                            callerPerms,
                            c.getCreatedAt()
                    );
                })
                .toList();
    }

    @Transactional
    public AccessDtos.CollectionSummary createCollection(AccessDtos.CreateCollectionRequest req, AccessCaller caller) {
        requireAdmin(caller, "Only system administrators can create collections");

        String normalizedCode = req.code().trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_]", "_");
        if (normalizedCode.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Collection code is required");
        }
        if (collectionRepository.findByCodeIgnoreCase(normalizedCode).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "A collection with code " + normalizedCode + " already exists");
        }

        Department ownerDept = null;
        if (req.ownerDepartmentCode() != null && !req.ownerDepartmentCode().isBlank()) {
            ownerDept = departmentRepository.findByCodeIgnoreCase(req.ownerDepartmentCode().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown department: " + req.ownerDepartmentCode()));
        }

        DocumentCollection collection = new DocumentCollection(
                UUID.randomUUID(),
                normalizedCode,
                req.name().trim(),
                req.description() != null ? req.description().trim() : null,
                ownerDept != null ? ownerDept.getId() : null,
                req.subjectCanView(),
                false,
                Instant.now()
        );
        collectionRepository.save(collection);

        auditService.recordAuth(caller.auditActor(), "COLLECTION_CREATED",
                "Created collection " + collection.getCode() + " (" + collection.getName() + ")");

        return new AccessDtos.CollectionSummary(
                collection.getId(),
                collection.getCode(),
                collection.getName(),
                collection.getDescription(),
                collection.getOwnerDepartmentId(),
                ownerDept != null ? ownerDept.getCode() : null,
                ownerDept != null ? ownerDept.getName() : null,
                collection.isSubjectCanView(),
                collection.isSandbox(),
                List.of(),
                collection.getCreatedAt()
        );
    }

    @Transactional
    public AccessDtos.CollectionSummary updateCollection(UUID collectionId, AccessDtos.UpdateCollectionRequest req, AccessCaller caller) {
        DocumentCollection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collection not found"));

        if (!caller.isSystemAdmin() && !accessPolicy.canManageCollection(caller, collectionId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators or collection managers can update this collection");
        }

        if (req.name() != null && !req.name().isBlank()) {
            collection.setName(req.name().trim());
        }
        if (req.description() != null) {
            collection.setDescription(req.description().trim());
        }
        if (req.subjectCanView() != null) {
            collection.setSubjectCanView(req.subjectCanView());
        }
        collectionRepository.save(collection);

        auditService.recordAuth(caller.auditActor(), "COLLECTION_UPDATED",
                "Updated collection " + collection.getCode() + " (subjectCanView=" + collection.isSubjectCanView() + ")");

        Department ownerDept = collection.getOwnerDepartmentId() != null
                ? departmentRepository.findById(collection.getOwnerDepartmentId()).orElse(null)
                : null;
        List<AccessPermission> callerPerms = accessPolicy.effectivePermissionsOn(caller, collection.getId()).stream()
                .sorted(Comparator.comparingInt(Enum::ordinal))
                .toList();

        return new AccessDtos.CollectionSummary(
                collection.getId(),
                collection.getCode(),
                collection.getName(),
                collection.getDescription(),
                collection.getOwnerDepartmentId(),
                ownerDept != null ? ownerDept.getCode() : null,
                ownerDept != null ? ownerDept.getName() : null,
                collection.isSubjectCanView(),
                collection.isSandbox(),
                callerPerms,
                collection.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<AccessDtos.GroupSummary> listGroups(AccessCaller caller) {
        requireAdmin(caller, "Only system administrators can view access groups");
        Map<UUID, Department> depts = departmentRepository.findAll().stream()
                .collect(Collectors.toMap(Department::getId, d -> d));
        List<User> allUsers = userRepository.findAllByOrderByCreatedAtDesc();
        Map<UUID, User> usersById = allUsers.stream().collect(Collectors.toMap(User::getId, u -> u));

        List<GroupMember> explicitMembers = groupMemberRepository.findAll();
        Map<UUID, List<GroupMember>> explicitByGroup = explicitMembers.stream()
                .collect(Collectors.groupingBy(GroupMember::getGroupId));

        return groupRepository.findAllByOrderByNameAsc().stream()
                .map(group -> {
                    Department dept = group.getDepartmentId() != null ? depts.get(group.getDepartmentId()) : null;
                    Map<UUID, AccessDtos.GroupMemberSummary> merged = new LinkedHashMap<>();

                    // Automatic department+position members
                    if (group.getDepartmentId() != null && group.getDefaultPosition() != null) {
                        for (User user : allUsers) {
                            if (group.getDepartmentId().equals(user.getDepartmentId())
                                    && user.getPosition() != null
                                    && group.getDefaultPosition().equalsIgnoreCase(user.getPosition().name())) {
                                merged.put(user.getId(), new AccessDtos.GroupMemberSummary(
                                        user.getId(),
                                        user.getName(),
                                        user.getEmail(),
                                        user.getDepartment(),
                                        user.getPosition().name(),
                                        true
                                ));
                            }
                        }
                    }

                    // Explicit group_members rows
                    for (GroupMember gm : explicitByGroup.getOrDefault(group.getId(), List.of())) {
                        User user = usersById.get(gm.getUserId());
                        if (user != null && !merged.containsKey(user.getId())) {
                            merged.put(user.getId(), new AccessDtos.GroupMemberSummary(
                                    user.getId(),
                                    user.getName(),
                                    user.getEmail(),
                                    user.getDepartment(),
                                    user.getPosition() != null ? user.getPosition().name() : null,
                                    false
                            ));
                        }
                    }

                    List<AccessDtos.GroupMemberSummary> memberList = new ArrayList<>(merged.values());
                    return new AccessDtos.GroupSummary(
                            group.getId(),
                            group.getCode(),
                            group.getName(),
                            group.getDescription(),
                            group.getDepartmentId(),
                            dept != null ? dept.getCode() : null,
                            dept != null ? dept.getName() : null,
                            group.getDefaultPosition(),
                            memberList.size(),
                            memberList,
                            group.getCreatedAt()
                    );
                })
                .toList();
    }

    @Transactional
    public AccessDtos.GroupSummary createGroup(AccessDtos.CreateGroupRequest req, AccessCaller caller) {
        requireAdmin(caller, "Only system administrators can create access groups");

        String code = req.code().trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_]", "_");
        if (groupRepository.findByCodeIgnoreCase(code).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Group code already exists: " + code);
        }

        Department dept = null;
        if (req.departmentCode() != null && !req.departmentCode().isBlank()) {
            dept = departmentRepository.findByCodeIgnoreCase(req.departmentCode().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown department: " + req.departmentCode()));
        }

        AccessGroup group = new AccessGroup(
                UUID.randomUUID(),
                code,
                req.name().trim(),
                req.description() != null ? req.description().trim() : null,
                dept != null ? dept.getId() : null,
                null,
                Instant.now()
        );
        groupRepository.save(group);
        auditService.recordAuth(caller.auditActor(), "GROUP_CREATED", "Created access group " + group.getCode());

        return new AccessDtos.GroupSummary(
                group.getId(),
                group.getCode(),
                group.getName(),
                group.getDescription(),
                group.getDepartmentId(),
                dept != null ? dept.getCode() : null,
                dept != null ? dept.getName() : null,
                null,
                0,
                List.of(),
                group.getCreatedAt()
        );
    }

    @Transactional
    public void addGroupMember(UUID groupId, UUID userId, AccessCaller caller) {
        requireAdmin(caller, "Only system administrators can modify group membership");
        AccessGroup group = groupRepository.findById(groupId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Group not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (groupMemberRepository.findByGroupIdAndUserId(groupId, userId).isPresent()) {
            return;
        }
        groupMemberRepository.save(new GroupMember(UUID.randomUUID(), groupId, userId, Instant.now()));
        auditService.recordAuth(caller.auditActor(), "GROUP_MEMBER_ADDED",
                "Added " + user.getEmail() + " to group " + group.getCode());
    }

    @Transactional
    public void removeGroupMember(UUID groupId, UUID userId, AccessCaller caller) {
        requireAdmin(caller, "Only system administrators can modify group membership");
        AccessGroup group = groupRepository.findById(groupId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Group not found"));
        groupMemberRepository.deleteByGroupIdAndUserId(groupId, userId);
        auditService.recordAuth(caller.auditActor(), "GROUP_MEMBER_REMOVED",
                "Removed user " + userId + " from group " + group.getCode());
    }

    @Transactional(readOnly = true)
    public List<AccessDtos.GrantSummary> listGrants(AccessCaller caller, UUID collectionId, PrincipalType principalType) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Use GET /api/v1/grants/me to inspect API client grants");
        }

        List<AccessGrant> grants = collectionId != null
                ? grantRepository.findByCollectionIdOrderByCreatedAtDesc(collectionId)
                : grantRepository.findAllByOrderByCreatedAtDesc();

        if (!caller.isSystemAdmin()) {
            Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
            Set<UUID> managedCollections = effective.entrySet().stream()
                    .filter(e -> e.getValue().contains(AccessPermission.MANAGE))
                    .map(Map.Entry::getKey)
                    .collect(Collectors.toSet());
            if (managedCollections.isEmpty()) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Only system administrators or collection managers can view grants. Use GET /api/v1/grants/me for your own permissions.");
            }
            grants = grants.stream()
                    .filter(g -> managedCollections.contains(g.getCollectionId()))
                    .toList();
        }

        if (principalType != null) {
            grants = grants.stream().filter(g -> g.getPrincipalType() == principalType).toList();
        }

        return toGrantSummaries(grants);
    }

    @Transactional(readOnly = true)
    public AccessDtos.EffectiveAccessResponse getMyEffectiveAccess(AccessCaller caller) {
        Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
        List<AccessDtos.EffectiveAccessEntry> entries = collectionRepository.findAllByOrderBySandboxAscNameAsc().stream()
                .map(c -> new AccessDtos.EffectiveAccessEntry(
                        c.getId(),
                        c.getCode(),
                        c.getName(),
                        c.isSandbox(),
                        c.isSubjectCanView(),
                        effective.getOrDefault(c.getId(), Set.of())
                ))
                .toList();

        return new AccessDtos.EffectiveAccessResponse(
                caller.auditActor(),
                caller.isApiClient(),
                caller.onBehalfOfEmail(),
                entries
        );
    }

    @Transactional
    public AccessDtos.GrantSummary createGrant(AccessDtos.CreateGrantRequest req, AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authenticated users may manage grants");
        }

        DocumentCollection collection = collectionRepository.findById(req.collectionId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collection not found"));

        boolean canManage = caller.isSystemAdmin() || accessPolicy.canManageCollection(caller, collection.getId());
        if (!canManage) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You must be a system administrator or hold MANAGE on this collection");
        }

        if (req.expiresAt() != null && req.expiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Grant expiration time must be in the future");
        }

        String principalLabel = validateAndResolvePrincipalLabel(req.principalType(), req.principalId());

        AccessGrant grant = grantRepository
                .findByPrincipalTypeAndPrincipalIdAndCollectionIdAndPermission(
                        req.principalType(), req.principalId(), req.collectionId(), req.permission()
                )
                .map(existing -> {
                    existing.setExpiresAt(req.expiresAt());
                    existing.setReason(req.reason());
                    return grantRepository.save(existing);
                })
                .orElseGet(() -> grantRepository.save(new AccessGrant(
                        UUID.randomUUID(),
                        req.principalType(),
                        req.principalId(),
                        req.collectionId(),
                        req.permission(),
                        req.expiresAt(),
                        caller.userId(),
                        req.reason() != null ? req.reason().trim() : null,
                        Instant.now()
                )));

        // ACCESS.md Rule 2: System admins manage settings but need a grant to read content. Audit self-grants!
        boolean isAdminSelfGrant = caller.isSystemAdmin()
                && req.principalType() == PrincipalType.USER
                && caller.userId().equals(req.principalId());

        String action = isAdminSelfGrant ? "ADMIN_SELF_GRANT" : "GRANT_CREATED";
        String details = "Granted " + req.permission() + " on " + collection.getCode()
                + " to " + req.principalType() + ":" + principalLabel
                + (req.expiresAt() != null ? " until " + req.expiresAt() : "")
                + (req.reason() != null && !req.reason().isBlank() ? " — " + req.reason().trim() : "");
        auditService.recordAuth(caller.auditActor(), action, details);

        return new AccessDtos.GrantSummary(
                grant.getId(),
                grant.getPrincipalType(),
                grant.getPrincipalId(),
                principalLabel,
                collection.getId(),
                collection.getCode(),
                collection.getName(),
                grant.getPermission(),
                grant.getExpiresAt(),
                grant.isActiveAt(Instant.now()),
                grant.getGrantedByUserId(),
                grant.getReason(),
                grant.getCreatedAt()
        );
    }

    @Transactional
    public void revokeGrant(UUID grantId, AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authenticated users may revoke grants");
        }
        AccessGrant grant = grantRepository.findById(grantId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Grant not found"));

        if (!caller.isSystemAdmin() && !accessPolicy.canManageCollection(caller, grant.getCollectionId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You must be a system administrator or hold MANAGE on this collection");
        }

        String colCode = collectionRepository.findById(grant.getCollectionId())
                .map(DocumentCollection::getCode)
                .orElse(grant.getCollectionId().toString());
        grantRepository.delete(grant);
        auditService.recordAuth(caller.auditActor(), "GRANT_REVOKED",
                "Revoked " + grant.getPermission() + " on " + colCode + " from " + grant.getPrincipalType() + ":" + grant.getPrincipalId());
    }

    private List<AccessDtos.GrantSummary> toGrantSummaries(List<AccessGrant> grants) {
        Instant now = Instant.now();
        Map<UUID, DocumentCollection> collections = collectionRepository.findAll().stream()
                .collect(Collectors.toMap(DocumentCollection::getId, c -> c));
        Map<UUID, String> userLabels = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, u -> u.getName() + " (" + u.getEmail() + ")"));
        Map<UUID, String> groupLabels = groupRepository.findAll().stream()
                .collect(Collectors.toMap(AccessGroup::getId, g -> g.getName() + " [" + g.getCode() + "]"));
        Map<UUID, String> clientLabels = apiClientRepository.findAll().stream()
                .collect(Collectors.toMap(ApiClient::getId, ApiClient::getName));

        Map<PrincipalType, Map<UUID, String>> labelMaps = new HashMap<>();
        labelMaps.put(PrincipalType.USER, userLabels);
        labelMaps.put(PrincipalType.GROUP, groupLabels);
        labelMaps.put(PrincipalType.API_CLIENT, clientLabels);

        return grants.stream()
                .map(g -> {
                    DocumentCollection col = collections.get(g.getCollectionId());
                    String label = labelMaps.getOrDefault(g.getPrincipalType(), Map.of())
                            .getOrDefault(g.getPrincipalId(), g.getPrincipalId().toString());
                    return new AccessDtos.GrantSummary(
                            g.getId(),
                            g.getPrincipalType(),
                            g.getPrincipalId(),
                            label,
                            g.getCollectionId(),
                            col != null ? col.getCode() : "UNKNOWN",
                            col != null ? col.getName() : "Unknown Collection",
                            g.getPermission(),
                            g.getExpiresAt(),
                            g.isActiveAt(now),
                            g.getGrantedByUserId(),
                            g.getReason(),
                            g.getCreatedAt()
                    );
                })
                .toList();
    }

    private String validateAndResolvePrincipalLabel(PrincipalType type, UUID id) {
        return switch (type) {
            case USER -> userRepository.findById(id)
                    .map(u -> u.getName() + " (" + u.getEmail() + ")")
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "User not found: " + id));
            case GROUP -> groupRepository.findById(id)
                    .map(g -> g.getName() + " [" + g.getCode() + "]")
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Group not found: " + id));
            case API_CLIENT -> apiClientRepository.findById(id)
                    .map(ApiClient::getName)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "API client not found: " + id));
        };
    }

    private void requireAdmin(AccessCaller caller, String message) {
        if (!caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, message);
        }
    }
}
