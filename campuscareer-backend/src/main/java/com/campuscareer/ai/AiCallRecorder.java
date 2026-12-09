package com.campuscareer.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes one ai_call_log row per AI call. REQUIRES_NEW = its own small transaction, so the log row is kept
 * even when the business action around it fails and rolls back (failed calls are exactly the ones we want to see).
 */
@Component
public class AiCallRecorder {

    private static final Logger log = LoggerFactory.getLogger(AiCallRecorder.class);

    private final AiCallLogRepository repository;

    public AiCallRecorder(AiCallLogRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String feature, String mode, boolean success, long latencyMs, String error) {
        try {
            repository.save(new AiCallLog(currentUserId(), feature, mode, success, (int) latencyMs, error));
        } catch (RuntimeException e) {
            // Logging must never break the feature itself.
            log.warn("Could not write ai_call_log row: {}", e.getMessage());
        }
    }

    /** The logged-in user, if this runs inside a web request; null for background jobs and the demo seeder. */
    private static Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return Long.valueOf(jwt.getSubject());
        }
        return null;
    }
}
