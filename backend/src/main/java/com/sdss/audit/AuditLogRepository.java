package com.sdss.audit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface AuditLogRepository extends JpaRepository<AuditLog, UUID>, JpaSpecificationExecutor<AuditLog> {
    List<AuditLog> findTop100ByOrderByCreatedAtDesc();

    @Query("select distinct a.action from AuditLog a order by a.action asc")
    List<String> findDistinctActions();
}
