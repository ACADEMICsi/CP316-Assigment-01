package com.sdss.audit;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(String actor, String action, UUID documentId, String details) {
        String safeActor = (actor == null || actor.isBlank()) ? "anonymous" : actor;
        AuditLog log = new AuditLog(
                UUID.randomUUID(),
                safeActor,
                action,
                documentId,
                details,
                Instant.now()
        );
        auditLogRepository.save(log);
    }

    @Transactional
    public void recordAuth(String actor, String action, String details) {
        record(actor, action, null, details);
    }
}
