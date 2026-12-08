package com.sdss.access;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CollectionAccessRequestRepository extends JpaRepository<CollectionAccessRequest, UUID> {

    List<CollectionAccessRequest> findAllByOrderByCreatedAtDesc();

    List<CollectionAccessRequest> findByRequesterUserIdOrderByCreatedAtDesc(UUID requesterUserId);

    List<CollectionAccessRequest> findByCollectionIdInOrderByCreatedAtDesc(Collection<UUID> collectionIds);

    boolean existsByRequesterUserIdAndCollectionIdAndPermissionAndTargetScopeAndStatus(
            UUID requesterUserId,
            UUID collectionId,
            AccessPermission permission,
            AccessRequestScope targetScope,
            AccessRequestStatus status
    );
}
