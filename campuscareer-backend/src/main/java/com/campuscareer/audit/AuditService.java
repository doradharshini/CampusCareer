package com.campuscareer.audit;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records important actions. Runs inside the caller's transaction on purpose:
 * if the action rolls back, its audit line rolls back too, so the log never claims something that did not happen.
 */
@Service
public class AuditService {

    private final AuditRepository repository;

    public AuditService(AuditRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(Long actorId, String action, String targetType, Long targetId, String details) {
        repository.save(new AuditEntry(actorId, action, targetType, targetId, details));
    }
}
