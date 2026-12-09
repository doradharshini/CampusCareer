package com.campuscareer.admin;

import com.campuscareer.ai.AiCallLog;
import com.campuscareer.ai.AiCallLogRepository;
import com.campuscareer.ai.AiClient;
import com.campuscareer.ai.AiDtos.AiHealth;
import com.campuscareer.audit.AuditEntry;
import com.campuscareer.audit.AuditRepository;
import com.campuscareer.common.PageResponse;
import com.campuscareer.knowledge.KnowledgeDocumentRepository;
import com.campuscareer.referral.ReferralRepository;
import com.campuscareer.referral.ReferralStatus;
import com.campuscareer.resume.ResumeRepository;
import com.campuscareer.resume.ResumeStatus;
import com.campuscareer.user.User;
import com.campuscareer.user.UserRepository;
import com.campuscareer.user.UserRole;
import com.campuscareer.user.UserStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Read-only numbers and logs for the admin dashboard. */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserRepository users;
    private final ReferralRepository referrals;
    private final ResumeRepository resumes;
    private final KnowledgeDocumentRepository documents;
    private final AiCallLogRepository aiCalls;
    private final AuditRepository audit;
    private final AiClient ai;

    public AdminController(UserRepository users, ReferralRepository referrals, ResumeRepository resumes,
                           KnowledgeDocumentRepository documents, AiCallLogRepository aiCalls, AuditRepository audit,
                           AiClient ai) {
        this.users = users;
        this.referrals = referrals;
        this.resumes = resumes;
        this.documents = documents;
        this.aiCalls = aiCalls;
        this.audit = audit;
        this.ai = ai;
    }

    public record AiCallStats(long total, long failed, long avgLatencyMs) {}

    public record Stats(Map<UserRole, Long> usersByRole, long activeUsers, Map<ReferralStatus, Long> referralsByStatus,
                        long resumesParsed, long knowledgeDocuments, AiCallStats aiCalls) {}

    public record AuditView(Long id, Long actorId, String actorEmail, String action, String targetType, Long targetId,
                            String details, Instant createdAt) {}

    public record AiCallView(Long id, Long userId, String feature, String mode, boolean success, int latencyMs,
                             String error, Instant createdAt) {}

    public record AiHealthView(boolean reachable, String mode, String embeddingProvider) {}

    @GetMapping("/stats")
    @Transactional(readOnly = true)
    public Stats stats() {
        Map<UserRole, Long> byRole = new LinkedHashMap<>();
        for (UserRole role : UserRole.values()) {
            byRole.put(role, users.countByRole(role));
        }
        Map<ReferralStatus, Long> byStatus = new LinkedHashMap<>();
        for (ReferralStatus status : ReferralStatus.values()) {
            byStatus.put(status, referrals.countByStatus(status));
        }
        return new Stats(byRole, users.countByStatus(UserStatus.ACTIVE), byStatus,
                resumes.countByStatus(ResumeStatus.PARSED), documents.count(),
                new AiCallStats(aiCalls.count(), aiCalls.countBySuccessFalse(), Math.round(aiCalls.averageLatencyMs())));
    }

    @GetMapping("/audit")
    @Transactional(readOnly = true)
    public PageResponse<AuditView> audit(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        Page<AuditEntry> rows = audit.findAll(newestFirst(page, size));
        Map<Long, String> emails = users.findAllById(rows.stream().map(AuditEntry::getActorId).filter(Objects::nonNull).toList())
                .stream().collect(Collectors.toMap(User::getId, User::getEmail));
        return PageResponse.of(rows, e -> new AuditView(e.getId(), e.getActorId(), emails.get(e.getActorId()), e.getAction(),
                e.getTargetType(), e.getTargetId(), e.getDetails(), e.getCreatedAt()));
    }

    @GetMapping("/ai-calls")
    @Transactional(readOnly = true)
    public PageResponse<AiCallView> aiCalls(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        Function<AiCallLog, AiCallView> view = l -> new AiCallView(l.getId(), l.getUserId(), l.getFeature(), l.getMode(),
                l.isSuccess(), l.getLatencyMs(), l.getError(), l.getCreatedAt());
        return PageResponse.of(aiCalls.findAll(newestFirst(page, size)), view);
    }

    @GetMapping("/ai-health")
    public AiHealthView aiHealth() {
        AiHealth health = ai.health();
        return health == null
                ? new AiHealthView(false, null, null)
                : new AiHealthView(true, health.mode(), health.embeddingProvider());
    }

    private static PageRequest newestFirst(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
    }
}
