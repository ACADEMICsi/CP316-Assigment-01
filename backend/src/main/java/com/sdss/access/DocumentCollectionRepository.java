package com.sdss.access;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DocumentCollectionRepository extends JpaRepository<DocumentCollection, UUID> {
    Optional<DocumentCollection> findByCodeIgnoreCase(String code);
    List<DocumentCollection> findAllByOrderBySandboxAscNameAsc();
    List<DocumentCollection> findBySubjectCanViewTrue();
}
