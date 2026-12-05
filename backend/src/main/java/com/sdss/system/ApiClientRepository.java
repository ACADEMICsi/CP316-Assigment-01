package com.sdss.system;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApiClientRepository extends JpaRepository<ApiClient, UUID> {
    Optional<ApiClient> findByKeyHash(String keyHash);
    Optional<ApiClient> findByNameIgnoreCase(String name);
    List<ApiClient> findAllByOrderByCreatedAtDesc();
    List<ApiClient> findByDeveloperUserIdOrderByCreatedAtDesc(UUID developerUserId);
}
