package com.sdss.audit;

import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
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

    @Transactional(readOnly = true)
    public List<AuditLogResponse> search(String action, String actor, UUID documentId, String query, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 200));
        Specification<AuditLog> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (action != null && !action.isBlank()) {
                predicates.add(cb.equal(cb.upper(root.get("action")), action.trim().toUpperCase(Locale.ROOT)));
            }
            if (actor != null && !actor.isBlank()) {
                String pattern = "%" + actor.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("actor")), pattern));
            }
            if (documentId != null) {
                predicates.add(cb.equal(root.get("documentId"), documentId));
            }
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("actor")), pattern),
                        cb.like(cb.lower(root.get("action")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("details"), "")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return auditLogRepository.findAll(
                spec,
                PageRequest.of(0, safeLimit, Sort.by(Sort.Direction.DESC, "createdAt"))
        ).getContent().stream().map(AuditLogResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<String> listActions() {
        return auditLogRepository.findDistinctActions();
    }
}
