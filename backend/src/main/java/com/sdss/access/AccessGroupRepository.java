package com.sdss.access;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccessGroupRepository extends JpaRepository<AccessGroup, UUID> {
    Optional<AccessGroup> findByCodeIgnoreCase(String code);
    Optional<AccessGroup> findByDepartmentIdAndDefaultPositionIgnoreCase(UUID departmentId, String defaultPosition);
    List<AccessGroup> findAllByOrderByNameAsc();
}
