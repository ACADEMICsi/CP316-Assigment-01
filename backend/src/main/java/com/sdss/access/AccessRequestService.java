package com.sdss.access;

import com.sdss.audit.AuditService;
import com.sdss.common.error.ApiException;
import com.sdss.common.security.AccessCaller;
import com.sdss.notification.UserNotificationService;
import com.sdss.user.Department;
import com.sdss.user.DepartmentRepository;
import com.sdss.user.User;
import com.sdss.user.UserPosition;
import com.sdss.user.UserRepository;
import com.sdss.user.UserStatus;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AccessRequestService {

    private final CollectionAccessRequestRepository requestRepository;
    private final DocumentCollectionRepository collectionRepository;
    private final AccessGrantRepository grantRepository;
    private final AccessGroupRepository groupRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final AccessPolicy accessPolicy;
    private final AuditService auditService;
    private final UserNotificationService userNotificationService;

    public AccessRequestService(
            CollectionAccessRequestRepository requestRepository,
            DocumentCollectionRepository collectionRepository,
            AccessGrantRepository grantRepository,
            AccessGroupRepository groupRepository,
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            AccessPolicy accessPolicy,
            AuditService auditService,
            UserNotificationService userNotificationService
    ) {
        this.requestRepository = requestRepository;
        this.collectionRepository = collectionRepository;
        this.grantRepository = grantRepository;
        this.groupRepository = groupRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.accessPolicy = accessPolicy;
        this.auditService = auditService;
        this.userNotificationService = userNotificationService;
    }

    @Transactional(readOnly = true)
    public List<AccessDtos.AccessRequestSummary> listRequests(AccessCaller caller) {
        User actor = requireHeadOrAdmin(caller);
        Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
        Set<UUID> managedIds = effective.entrySet().stream()
                .filter(e -> e.getValue().contains(AccessPermission.MANAGE))
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());

        List<CollectionAccessRequest> rows;
        if (caller.isSystemAdmin()) {
            rows = requestRepository.findAllByOrderByCreatedAtDesc();
        } else {
            Map<UUID, CollectionAccessRequest> merged = new LinkedHashMap<>();
            if (!managedIds.isEmpty()) {
                for (CollectionAccessRequest req : requestRepository.findByCollectionIdInOrderByCreatedAtDesc(managedIds)) {
                    merged.put(req.getId(), req);
                }
            }
            for (CollectionAccessRequest req : requestRepository.findByRequesterUserIdOrderByCreatedAtDesc(actor.getId())) {
                merged.put(req.getId(), req);
            }
            rows = merged.values().stream()
                    .sorted(Comparator.comparing(CollectionAccessRequest::getCreatedAt).reversed())
                    .toList();
        }

        return toSummaries(rows, caller, managedIds);
    }

    @Transactional
    public AccessDtos.AccessRequestSummary createRequest(AccessDtos.CreateAccessRequest req, AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only department heads can request collection access");
        }
        User requester = userRepository.findById(caller.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (requester.getPosition() != UserPosition.HEAD) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only department heads can submit cross-department access requests");
        }

        DocumentCollection collection = collectionRepository.findById(req.collectionId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collection not found"));
        if (collection.isSandbox()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Sandbox collections are reserved for external system testing");
        }
        if (req.permission() == AccessPermission.MANAGE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can request READ or SUBMIT access; collection ownership (MANAGE) is assigned by administrators");
        }
        if (req.expiresAt() != null && req.expiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Requested end date must be in the future");
        }

        AccessRequestScope scope = req.targetScope() != null ? req.targetScope() : AccessRequestScope.SELF;
        if (accessPolicy.canManageCollection(caller, collection.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You already manage this collection");
        }
        if (scope == AccessRequestScope.SELF
                && accessPolicy.effectivePermissionsOn(caller, collection.getId()).contains(req.permission())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You already hold " + req.permission() + " permission on this collection");
        }

        boolean duplicate = requestRepository.existsByRequesterUserIdAndCollectionIdAndPermissionAndTargetScopeAndStatus(
                requester.getId(),
                collection.getId(),
                req.permission(),
                scope,
                AccessRequestStatus.PENDING
        );
        if (duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "You already have a pending access request for this collection and permission");
        }

        CollectionAccessRequest saved = requestRepository.save(new CollectionAccessRequest(
                UUID.randomUUID(),
                requester.getId(),
                requester.getDepartmentId(),
                collection.getId(),
                req.permission(),
                scope,
                req.reason().trim(),
                req.expiresAt(),
                Instant.now()
        ));

        String scopeLabel = scope == AccessRequestScope.DEPARTMENT ? "their department" : "themselves";
        String deptName = requester.getDepartment() != null ? requester.getDepartment() : "another department";
        auditService.recordAuth(
                caller.auditActor(),
                "ACCESS_REQUEST_CREATED",
                "Requested " + req.permission() + " on " + collection.getCode() + " for " + scopeLabel + " - " + req.reason().trim()
        );

        // Notify ONLY the owning department heads who manage this collection
        Set<UUID> reviewerIds = resolveCollectionManagers(collection, requester.getId());
        for (UUID reviewerId : reviewerIds) {
            userNotificationService.notifyUser(
                    reviewerId,
                    requester.getId(),
                    "ACCESS_REQUEST_SUBMITTED",
                    "Access request from " + deptName,
                    requester.getName() + " (" + deptName + ") requested " + req.permission()
                            + " access to " + collection.getName() + " for " + scopeLabel + ".",
                    "/access?tab=requests",
                    null
            );
        }

        Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
        Set<UUID> managedIds = effective.entrySet().stream()
                .filter(e -> e.getValue().contains(AccessPermission.MANAGE))
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());
        return toSummaries(List.of(saved), caller, managedIds).get(0);
    }

    @Transactional
    public AccessDtos.AccessRequestSummary decideRequest(
            UUID requestId,
            AccessDtos.DecideAccessRequest decisionReq,
            AccessCaller caller
    ) {
        User decider = requireHeadOrAdmin(caller);
        CollectionAccessRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Access request not found"));

        if (req.getStatus() != AccessRequestStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "This access request has already been decided");
        }
        if (decisionReq.decision() != AccessRequestStatus.APPROVED && decisionReq.decision() != AccessRequestStatus.DENIED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Decision must be APPROVED or DENIED");
        }

        boolean canManage = caller.isSystemAdmin() || accessPolicy.canManageCollection(caller, req.getCollectionId());
        if (!canManage) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the owning department head or an administrator can decide this request");
        }
        if (decider.getId().equals(req.getRequesterUserId()) && !caller.isSystemAdmin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot approve or deny your own access request");
        }

        DocumentCollection collection = collectionRepository.findById(req.getCollectionId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collection not found"));

        Instant now = Instant.now();
        String cleanNote = decisionReq.decisionNote() != null && !decisionReq.decisionNote().isBlank()
                ? decisionReq.decisionNote().trim()
                : null;
        req.decide(decisionReq.decision(), decider.getId(), cleanNote, now);
        requestRepository.save(req);

        if (decisionReq.decision() == AccessRequestStatus.APPROVED) {
            applyApprovedGrant(req, decider.getId(), now);
        }

        String action = decisionReq.decision() == AccessRequestStatus.APPROVED
                ? "ACCESS_REQUEST_APPROVED"
                : "ACCESS_REQUEST_DENIED";
        auditService.recordAuth(
                caller.auditActor(),
                action,
                decisionReq.decision() + " " + req.getPermission() + " on " + collection.getCode()
                        + " for request " + req.getId() + (cleanNote != null ? " - " + cleanNote : "")
        );

        String verb = decisionReq.decision() == AccessRequestStatus.APPROVED ? "approved" : "denied";
        String deciderDept = decider.getDepartment() != null ? " (" + decider.getDepartment() + ")" : "";
        userNotificationService.notifyUser(
                req.getRequesterUserId(),
                decider.getId(),
                action,
                "Access request " + verb,
                decider.getName() + deciderDept + " " + verb + " your " + req.getPermission()
                        + " access request for " + collection.getName()
                        + (cleanNote != null ? ". Note: " + cleanNote : "."),
                "/access?tab=requests",
                null
        );

        Map<UUID, Set<AccessPermission>> effective = accessPolicy.effectivePermissions(caller);
        Set<UUID> managedIds = effective.entrySet().stream()
                .filter(e -> e.getValue().contains(AccessPermission.MANAGE))
                .map(Map.Entry::getKey)
                .collect(Collectors.toSet());
        return toSummaries(List.of(req), caller, managedIds).get(0);
    }

    private void applyApprovedGrant(CollectionAccessRequest req, UUID grantedByUserId, Instant now) {
        String grantReason = "Approved cross-department request: " + req.getReason();
        if (req.getTargetScope() == AccessRequestScope.DEPARTMENT && req.getRequesterDepartmentId() != null) {
            List<AccessGroup> deptGroups = new ArrayList<>();
            groupRepository.findByDepartmentIdAndDefaultPositionIgnoreCase(req.getRequesterDepartmentId(), "HEAD")
                    .ifPresent(deptGroups::add);
            groupRepository.findByDepartmentIdAndDefaultPositionIgnoreCase(req.getRequesterDepartmentId(), "OFFICER")
                    .ifPresent(deptGroups::add);
            if (!deptGroups.isEmpty()) {
                for (AccessGroup group : deptGroups) {
                    upsertGrant(PrincipalType.GROUP, group.getId(), req.getCollectionId(), req.getPermission(),
                            req.getExpiresAt(), grantedByUserId, grantReason, now);
                }
                return;
            }
        }
        upsertGrant(PrincipalType.USER, req.getRequesterUserId(), req.getCollectionId(), req.getPermission(),
                req.getExpiresAt(), grantedByUserId, grantReason, now);
    }

    private void upsertGrant(
            PrincipalType principalType,
            UUID principalId,
            UUID collectionId,
            AccessPermission permission,
            Instant expiresAt,
            UUID grantedByUserId,
            String reason,
            Instant now
    ) {
        AccessGrant grant = grantRepository
                .findByPrincipalTypeAndPrincipalIdAndCollectionIdAndPermission(
                        principalType, principalId, collectionId, permission
                )
                .map(existing -> {
                    existing.setExpiresAt(expiresAt);
                    existing.setReason(reason);
                    return existing;
                })
                .orElseGet(() -> new AccessGrant(
                        UUID.randomUUID(),
                        principalType,
                        principalId,
                        collectionId,
                        permission,
                        expiresAt,
                        grantedByUserId,
                        reason,
                        now
                ));
        grantRepository.save(grant);
    }

    private Set<UUID> resolveCollectionManagers(DocumentCollection collection, UUID excludeUserId) {
        Instant now = Instant.now();
        Set<UUID> managers = new HashSet<>();

        // 1. Direct USER or GROUP MANAGE grants on this collection
        List<AccessGrant> grants = grantRepository.findByCollectionIdOrderByCreatedAtDesc(collection.getId());
        Set<UUID> manageGroupIds = new HashSet<>();
        for (AccessGrant g : grants) {
            if (g.getPermission() == AccessPermission.MANAGE && g.isActiveAt(now)) {
                if (g.getPrincipalType() == PrincipalType.USER) {
                    managers.add(g.getPrincipalId());
                } else if (g.getPrincipalType() == PrincipalType.GROUP) {
                    manageGroupIds.add(g.getPrincipalId());
                }
            }
        }

        // Resolve automatic HEAD users for owning department and matching MANAGE groups
        List<User> allUsers = userRepository.findAll();
        Map<UUID, AccessGroup> groupMap = manageGroupIds.isEmpty()
                ? Map.of()
                : groupRepository.findAllById(manageGroupIds).stream()
                        .collect(Collectors.toMap(AccessGroup::getId, g -> g));

        for (User u : allUsers) {
            if (u.getStatus() != UserStatus.ACTIVE) continue;
            if (excludeUserId != null && excludeUserId.equals(u.getId())) continue;
            if (collection.getOwnerDepartmentId() != null
                    && collection.getOwnerDepartmentId().equals(u.getDepartmentId())
                    && u.getPosition() == UserPosition.HEAD) {
                managers.add(u.getId());
                continue;
            }
            for (AccessGroup group : groupMap.values()) {
                if (group.getDepartmentId() != null
                        && group.getDepartmentId().equals(u.getDepartmentId())
                        && group.getDefaultPosition() != null
                        && u.getPosition() != null
                        && group.getDefaultPosition().equalsIgnoreCase(u.getPosition().name())) {
                    managers.add(u.getId());
                }
            }
        }

        managers.remove(excludeUserId);
        return managers;
    }

    private User requireHeadOrAdmin(AccessCaller caller) {
        if (!caller.isUser()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only department heads and system administrators can view access requests");
        }
        User user = userRepository.findById(caller.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (!caller.isSystemAdmin() && user.getPosition() != UserPosition.HEAD) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only department heads can view or manage collection access requests");
        }
        return user;
    }

    private List<AccessDtos.AccessRequestSummary> toSummaries(
            List<CollectionAccessRequest> rows,
            AccessCaller caller,
            Set<UUID> managedIds
    ) {
        Map<UUID, User> users = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        Map<UUID, DocumentCollection> collections = collectionRepository.findAll().stream()
                .collect(Collectors.toMap(DocumentCollection::getId, c -> c));
        Map<UUID, Department> depts = departmentRepository.findAll().stream()
                .collect(Collectors.toMap(Department::getId, d -> d));

        return rows.stream().map(r -> {
            User requester = users.get(r.getRequesterUserId());
            User decider = r.getDecidedByUserId() != null ? users.get(r.getDecidedByUserId()) : null;
            DocumentCollection col = collections.get(r.getCollectionId());
            Department reqDept = r.getRequesterDepartmentId() != null ? depts.get(r.getRequesterDepartmentId()) : null;
            Department ownerDept = (col != null && col.getOwnerDepartmentId() != null)
                    ? depts.get(col.getOwnerDepartmentId())
                    : null;

            boolean isMine = caller.userId().equals(r.getRequesterUserId());
            boolean isIncoming = caller.isSystemAdmin() || managedIds.contains(r.getCollectionId());
            String direction = isMine && isIncoming ? "BOTH" : (isIncoming ? "INCOMING" : "OUTGOING");
            boolean canDecide = r.getStatus() == AccessRequestStatus.PENDING
                    && isIncoming
                    && (!isMine || caller.isSystemAdmin());

            return new AccessDtos.AccessRequestSummary(
                    r.getId(),
                    r.getRequesterUserId(),
                    requester != null ? requester.getName() : "Unknown user",
                    requester != null ? requester.getEmail() : "",
                    reqDept != null ? reqDept.getName() : (requester != null ? requester.getDepartment() : null),
                    r.getCollectionId(),
                    col != null ? col.getCode() : "UNKNOWN",
                    col != null ? col.getName() : "Unknown Collection",
                    ownerDept != null ? ownerDept.getName() : null,
                    r.getPermission(),
                    r.getTargetScope(),
                    r.getReason(),
                    r.getExpiresAt(),
                    r.getStatus(),
                    decider != null ? decider.getName() : null,
                    r.getDecisionNote(),
                    r.getDecidedAt(),
                    r.getCreatedAt(),
                    direction,
                    canDecide
            );
        }).toList();
    }
}
