package com.sdss.access;

import com.sdss.common.security.AccessCaller;
import com.sdss.document.Document;
import com.sdss.document.DocumentShare;
import com.sdss.document.DocumentShareRepository;
import com.sdss.user.User;
import com.sdss.user.UserRepository;
import com.sdss.user.UserStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collections;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Single authoritative decision point for all SDSS document and collection access rules.
 * Enforces Revision 3 Section 3, Section 4 (X-On-Behalf-Of overlap), and ACCESS.md Rules 1-10.
 */
@Service
@Transactional(readOnly = true)
public class AccessPolicy {

    private final AccessGrantRepository grantRepository;
    private final AccessGroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final DocumentCollectionRepository collectionRepository;
    private final UserRepository userRepository;
    private final DocumentShareRepository documentShareRepository;

    public AccessPolicy(
            AccessGrantRepository grantRepository,
            AccessGroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            DocumentCollectionRepository collectionRepository,
            UserRepository userRepository,
            DocumentShareRepository documentShareRepository
    ) {
        this.grantRepository = grantRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.collectionRepository = collectionRepository;
        this.userRepository = userRepository;
        this.documentShareRepository = documentShareRepository;
    }

    /**
     * Effective expanded capabilities per collection for the caller.
     * MANAGE implies {MANAGE, READ, SUBMIT}. Default deny: empty map if no active grants.
     * When an API client sends X-On-Behalf-Of, returns the strict intersection of client and user capabilities.
     */
    public Map<UUID, Set<AccessPermission>> effectivePermissions(AccessCaller caller) {
        Instant now = Instant.now();
        if (caller.isUser()) {
            return effectivePermissionsForUser(caller.userId(), now);
        }
        if (caller.isApiClient()) {
            Map<UUID, Set<AccessPermission>> clientPerms = effectivePermissionsForApiClient(caller.apiClientId(), now);
            if (!caller.hasOnBehalfOf()) {
                return clientPerms;
            }
            if (!caller.onBehalfOfActive() || caller.onBehalfOfUserId() == null) {
                return Collections.emptyMap();
            }
            Map<UUID, Set<AccessPermission>> userPerms = effectivePermissionsForUser(caller.onBehalfOfUserId(), now);
            return intersectPermissions(clientPerms, userPerms);
        }
        return Collections.emptyMap();
    }

    public Set<AccessPermission> effectivePermissionsOn(AccessCaller caller, UUID collectionId) {
        if (collectionId == null) {
            return Collections.emptySet();
        }
        return effectivePermissions(caller).getOrDefault(collectionId, Collections.emptySet());
    }

    public boolean canSubmit(AccessCaller caller, UUID collectionId) {
        return effectivePermissionsOn(caller, collectionId).contains(AccessPermission.SUBMIT);
    }

    public boolean canReadCollection(AccessCaller caller, UUID collectionId) {
        return effectivePermissionsOn(caller, collectionId).contains(AccessPermission.READ);
    }

    public boolean canManageCollection(AccessCaller caller, UUID collectionId) {
        return effectivePermissionsOn(caller, collectionId).contains(AccessPermission.MANAGE);
    }

    public boolean hasAnyGrantOn(AccessCaller caller, UUID collectionId) {
        return !effectivePermissionsOn(caller, collectionId).isEmpty();
    }

    /**
     * ACCESS.md Rule 10: Only collection MANAGE holders or an API client with SUBMIT may set the subject user.
     */
    public boolean canSetSubjectUser(AccessCaller caller, UUID collectionId) {
        if (canManageCollection(caller, collectionId)) {
            return true;
        }
        return caller.isApiClient() && canSubmit(caller, collectionId);
    }

    /**
     * ACCESS.md Rule 7: Moving a document requires MANAGE on both source and destination collections.
     */
    public boolean canMoveDocument(AccessCaller caller, UUID fromCollectionId, UUID toCollectionId) {
        return canManageCollection(caller, fromCollectionId) && canManageCollection(caller, toCollectionId);
    }

    /**
     * Collection owners (MANAGE holders) approve or reject permissions for their collection.
     * System Admins may approve Sandbox or act as fallback when managing system onboarding.
     */
    public boolean canApproveCollection(AccessCaller caller, UUID collectionId) {
        if (!caller.isUser()) {
            return false;
        }
        if (canManageCollection(caller, collectionId)) {
            return true;
        }
        if (caller.isSystemAdmin()) {
            return collectionRepository.findById(collectionId)
                    .map(DocumentCollection::isSandbox)
                    .orElse(false);
        }
        return false;
    }

    /**
     * ACCESS.md Rule 1 & Rule 2 & Rule 3 & Section 4 X-On-Behalf-Of overlap.
     * Evaluates whether the caller may read (view details, extracted text, or download) a document.
     */
    public boolean canReadDocument(AccessCaller caller, Document doc) {
        if (doc == null || doc.getCollectionId() == null) {
            return false;
        }
        UUID collectionId = doc.getCollectionId();
        Instant now = Instant.now();

        if (caller.isUser()) {
            return canUserReadDocument(caller.userId(), doc, now);
        }

        if (caller.isApiClient()) {
            boolean clientAllowed = canApiClientReadDocument(caller.apiClientId(), doc, now);
            if (!clientAllowed) {
                return false;
            }
            if (!caller.hasOnBehalfOf()) {
                return true;
            }
            if (!caller.onBehalfOfActive() || caller.onBehalfOfUserId() == null) {
                return false;
            }
            // X-On-Behalf-Of can only narrow access: both client AND named user must be allowed.
            return canUserReadDocument(caller.onBehalfOfUserId(), doc, now);
        }

        return false;
    }

    /**
     * Produces the SQL-ready visibility scope so DocumentRepository filters rows inside the query
     * (ACCESS.md Rule 4).
     */
    public DocumentReadScope buildReadScope(AccessCaller caller) {
        Instant now = Instant.now();
        Map<UUID, Set<AccessPermission>> effective = effectivePermissions(caller);

        Set<UUID> readableCollectionIds = new HashSet<>();
        Set<UUID> submitOwnCollectionIds = new HashSet<>();

        for (Map.Entry<UUID, Set<AccessPermission>> entry : effective.entrySet()) {
            Set<AccessPermission> perms = entry.getValue();
            if (perms.contains(AccessPermission.READ)) {
                readableCollectionIds.add(entry.getKey());
            } else if (perms.contains(AccessPermission.SUBMIT)) {
                submitOwnCollectionIds.add(entry.getKey());
            }
        }

        Set<UUID> subjectViewableCollectionIds = new HashSet<>();
        UUID subjectUserId = null;

        if (caller.isUser()) {
            Set<UUID> sharedDocumentIds = new HashSet<>();
            Optional<User> userOpt = userRepository.findById(caller.userId());
            if (userOpt.isPresent() && userOpt.get().getStatus() == UserStatus.ACTIVE) {
                subjectUserId = caller.userId();
                for (DocumentCollection col : collectionRepository.findBySubjectCanViewTrue()) {
                    subjectViewableCollectionIds.add(col.getId());
                }
                for (DocumentShare share : documentShareRepository.findBySharedWithUserId(caller.userId())) {
                    if (share.isActiveAt(now)) {
                        sharedDocumentIds.add(share.getDocumentId());
                    }
                }
            }
            return new DocumentReadScope(
                    readableCollectionIds,
                    submitOwnCollectionIds,
                    caller.userId(),
                    null,
                    subjectViewableCollectionIds,
                    subjectUserId,
                    sharedDocumentIds
            );
        }

        if (caller.isApiClient()) {
            if (!caller.hasOnBehalfOf()) {
                return new DocumentReadScope(
                        readableCollectionIds,
                        submitOwnCollectionIds,
                        null,
                        caller.apiClientId(),
                        Collections.emptySet(),
                        null,
                        Collections.emptySet()
                );
            }
            // API client with X-On-Behalf-Of
            if (!caller.onBehalfOfActive() || caller.onBehalfOfUserId() == null) {
                return DocumentReadScope.empty();
            }
            // Subject view applies only if the API client itself can read that collection
            Map<UUID, Set<AccessPermission>> clientRaw = effectivePermissionsForApiClient(caller.apiClientId(), now);
            for (DocumentCollection col : collectionRepository.findBySubjectCanViewTrue()) {
                Set<AccessPermission> cPerms = clientRaw.getOrDefault(col.getId(), Collections.emptySet());
                if (cPerms.contains(AccessPermission.READ)) {
                    subjectViewableCollectionIds.add(col.getId());
                }
            }
            return new DocumentReadScope(
                    readableCollectionIds,
                    submitOwnCollectionIds,
                    caller.onBehalfOfUserId(),
                    caller.apiClientId(),
                    subjectViewableCollectionIds,
                    subjectViewableCollectionIds.isEmpty() ? null : caller.onBehalfOfUserId(),
                    Collections.emptySet()
            );
        }

        return DocumentReadScope.empty();
    }

    /**
     * Resolves a caller's default collection when uploading without an explicit collectionCode
     * (backward compatibility for callers that omit collectionCode).
     */
    public Optional<DocumentCollection> resolveDefaultSubmitCollection(AccessCaller caller) {
        Map<UUID, Set<AccessPermission>> perms = effectivePermissions(caller);
        Set<UUID> submittableIds = new HashSet<>();
        for (Map.Entry<UUID, Set<AccessPermission>> entry : perms.entrySet()) {
            if (entry.getValue().contains(AccessPermission.SUBMIT)) {
                submittableIds.add(entry.getKey());
            }
        }
        if (submittableIds.isEmpty()) {
            return Optional.empty();
        }

        List<DocumentCollection> candidates = collectionRepository.findAllById(submittableIds);
        if (caller.isUser()) {
            Optional<User> userOpt = userRepository.findById(caller.userId());
            if (userOpt.isPresent() && userOpt.get().getDepartmentId() != null) {
                UUID deptId = userOpt.get().getDepartmentId();
                Optional<DocumentCollection> ownDeptCollection = candidates.stream()
                        .filter(c -> !c.isSandbox() && deptId.equals(c.getOwnerDepartmentId()))
                        .findFirst();
                if (ownDeptCollection.isPresent()) {
                    return ownDeptCollection;
                }
            }
        }
        // Prefer non-sandbox if available, else Sandbox
        return candidates.stream()
                .filter(c -> !c.isSandbox())
                .findFirst()
                .or(() -> candidates.stream().findFirst());
    }

    public Set<UUID> resolveUserGroupIds(User user) {
        Set<UUID> groupIds = new HashSet<>();
        for (GroupMember member : groupMemberRepository.findByUserId(user.getId())) {
            groupIds.add(member.getGroupId());
        }
        if (user.getDepartmentId() != null && user.getPosition() != null) {
            groupRepository.findByDepartmentIdAndDefaultPositionIgnoreCase(
                    user.getDepartmentId(),
                    user.getPosition().name()
            ).ifPresent(g -> groupIds.add(g.getId()));
        }
        return groupIds;
    }

    private boolean canUserReadDocument(UUID userId, Document doc, Instant now) {
        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty() || userOpt.get().getStatus() != UserStatus.ACTIVE) {
            return false;
        }
        Map<UUID, Set<AccessPermission>> perms = effectivePermissionsForUser(userOpt.get(), now);
        Set<AccessPermission> colPerms = perms.getOrDefault(doc.getCollectionId(), Collections.emptySet());
        if (colPerms.contains(AccessPermission.READ)) {
            return true;
        }
        if (colPerms.contains(AccessPermission.SUBMIT)
                && (userId.equals(doc.getOwnerUserId()) || userId.equals(doc.getSubmittedOnBehalfOfUserId()))) {
            return true;
        }
        if (userId.equals(doc.getSubjectUserId())) {
            boolean subjectAllowed = collectionRepository.findById(doc.getCollectionId())
                    .map(DocumentCollection::isSubjectCanView)
                    .orElse(false);
            if (subjectAllowed) {
                return true;
            }
        }
        return documentShareRepository.findByDocumentIdAndSharedWithUserId(doc.getId(), userId)
                .map(share -> share.isActiveAt(now))
                .orElse(false);
    }

    private boolean canApiClientReadDocument(UUID apiClientId, Document doc, Instant now) {
        Map<UUID, Set<AccessPermission>> perms = effectivePermissionsForApiClient(apiClientId, now);
        Set<AccessPermission> colPerms = perms.getOrDefault(doc.getCollectionId(), Collections.emptySet());
        if (colPerms.contains(AccessPermission.READ)) {
            return true;
        }
        return colPerms.contains(AccessPermission.SUBMIT) && apiClientId.equals(doc.getApiClientId());
    }

    private Map<UUID, Set<AccessPermission>> effectivePermissionsForUser(UUID userId, Instant now) {
        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty() || userOpt.get().getStatus() != UserStatus.ACTIVE) {
            return Collections.emptyMap();
        }
        return effectivePermissionsForUser(userOpt.get(), now);
    }

    private Map<UUID, Set<AccessPermission>> effectivePermissionsForUser(User user, Instant now) {
        Map<UUID, Set<AccessPermission>> map = new HashMap<>();

        List<AccessGrant> userGrants = grantRepository.findByPrincipalTypeAndPrincipalId(PrincipalType.USER, user.getId());
        addActiveGrants(map, userGrants, now);

        Set<UUID> groupIds = resolveUserGroupIds(user);
        if (!groupIds.isEmpty()) {
            List<AccessGrant> groupGrants = grantRepository.findByPrincipalTypeAndPrincipalIdIn(PrincipalType.GROUP, groupIds);
            addActiveGrants(map, groupGrants, now);
        }

        return map;
    }

    private Map<UUID, Set<AccessPermission>> effectivePermissionsForApiClient(UUID apiClientId, Instant now) {
        Map<UUID, Set<AccessPermission>> map = new HashMap<>();
        List<AccessGrant> clientGrants = grantRepository.findByPrincipalTypeAndPrincipalId(PrincipalType.API_CLIENT, apiClientId);
        addActiveGrants(map, clientGrants, now);
        return map;
    }

    private void addActiveGrants(Map<UUID, Set<AccessPermission>> target, List<AccessGrant> grants, Instant now) {
        for (AccessGrant grant : grants) {
            if (!grant.isActiveAt(now)) {
                continue;
            }
            Set<AccessPermission> set = target.computeIfAbsent(grant.getCollectionId(), k -> EnumSet.noneOf(AccessPermission.class));
            switch (grant.getPermission()) {
                case MANAGE -> {
                    set.add(AccessPermission.MANAGE);
                    set.add(AccessPermission.READ);
                    set.add(AccessPermission.SUBMIT);
                }
                case READ -> set.add(AccessPermission.READ);
                case SUBMIT -> set.add(AccessPermission.SUBMIT);
            }
        }
    }

    private Map<UUID, Set<AccessPermission>> intersectPermissions(
            Map<UUID, Set<AccessPermission>> left,
            Map<UUID, Set<AccessPermission>> right
    ) {
        Map<UUID, Set<AccessPermission>> result = new HashMap<>();
        for (Map.Entry<UUID, Set<AccessPermission>> entry : left.entrySet()) {
            Set<AccessPermission> other = right.get(entry.getKey());
            if (other == null || other.isEmpty()) {
                continue;
            }
            EnumSet<AccessPermission> overlap = EnumSet.noneOf(AccessPermission.class);
            for (AccessPermission perm : entry.getValue()) {
                if (other.contains(perm)) {
                    overlap.add(perm);
                }
            }
            if (!overlap.isEmpty()) {
                result.put(entry.getKey(), overlap);
            }
        }
        return result;
    }

    public record DocumentReadScope(
            Set<UUID> readableCollectionIds,
            Set<UUID> submitOwnCollectionIds,
            UUID ownUserId,
            UUID ownApiClientId,
            Set<UUID> subjectViewableCollectionIds,
            UUID subjectUserId,
            Set<UUID> sharedDocumentIds
    ) {
        public static DocumentReadScope empty() {
            return new DocumentReadScope(
                    Collections.emptySet(),
                    Collections.emptySet(),
                    null,
                    null,
                    Collections.emptySet(),
                    null,
                    Collections.emptySet()
            );
        }

        public boolean isEmpty() {
            return readableCollectionIds.isEmpty()
                    && submitOwnCollectionIds.isEmpty()
                    && sharedDocumentIds.isEmpty()
                    && (subjectViewableCollectionIds.isEmpty() || subjectUserId == null);
        }
    }
}
