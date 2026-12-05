package com.sdss.access;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccessGrantRepository extends JpaRepository<AccessGrant, UUID> {
    List<AccessGrant> findByPrincipalTypeAndPrincipalId(PrincipalType principalType, UUID principalId);
    List<AccessGrant> findByPrincipalTypeAndPrincipalIdIn(PrincipalType principalType, Collection<UUID> principalIds);
    List<AccessGrant> findByCollectionIdOrderByCreatedAtDesc(UUID collectionId);
    List<AccessGrant> findAllByOrderByCreatedAtDesc();
    Optional<AccessGrant> findByPrincipalTypeAndPrincipalIdAndCollectionIdAndPermission(
            PrincipalType principalType,
            UUID principalId,
            UUID collectionId,
            AccessPermission permission
    );
    void deleteByPrincipalTypeAndPrincipalId(PrincipalType principalType, UUID principalId);
}
