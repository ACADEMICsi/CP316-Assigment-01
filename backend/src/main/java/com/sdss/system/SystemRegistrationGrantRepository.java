package com.sdss.system;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface SystemRegistrationGrantRepository extends JpaRepository<SystemRegistrationGrant, UUID> {
    List<SystemRegistrationGrant> findByRegistrationId(UUID registrationId);
    List<SystemRegistrationGrant> findByRegistrationIdIn(Collection<UUID> registrationIds);
}
