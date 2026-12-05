package com.sdss.system;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SystemRegistrationRepository extends JpaRepository<SystemRegistration, UUID> {
    List<SystemRegistration> findAllByOrderByCreatedAtDesc();
    List<SystemRegistration> findByDeveloperUserIdOrderByCreatedAtDesc(UUID developerUserId);
    List<SystemRegistration> findByRequestedByUserId(UUID requestedByUserId);
}
