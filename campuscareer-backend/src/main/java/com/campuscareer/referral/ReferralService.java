package com.campuscareer.referral;

import com.campuscareer.ai.AiClient;
import com.campuscareer.ai.AiDtos;
import com.campuscareer.audit.AuditService;
import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.Caller;
import com.campuscareer.common.ConflictException;
import com.campuscareer.common.NotFoundException;
import com.campuscareer.profile.AlumniProfile;
import com.campuscareer.profile.ProfileService;
import com.campuscareer.profile.UserProfile;
import com.campuscareer.referral.ReferralDtos.AlumniSide;
import com.campuscareer.referral.ReferralDtos.CreateReferralRequest;
import com.campuscareer.referral.ReferralDtos.DraftReferralRequest;
import com.campuscareer.referral.ReferralDtos.DraftResponse;
import com.campuscareer.referral.ReferralDtos.ReferralResponse;
import com.campuscareer.referral.ReferralDtos.StudentSide;
import com.campuscareer.user.User;
import com.campuscareer.user.UserRepository;
import com.campuscareer.user.UserRole;
import com.campuscareer.user.UserStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ReferralService {

    private static final Logger log = LoggerFactory.getLogger(ReferralService.class);
    static final Duration EXPIRES_AFTER = Duration.ofDays(14);
    private static final Set<ReferralStatus> OPEN = Set.of(ReferralStatus.REQUESTED, ReferralStatus.ACCEPTED);

    private final ReferralRepository referrals;
    private final UserRepository users;
    private final ProfileService profiles;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final AiClient ai;

    public ReferralService(ReferralRepository referrals, UserRepository users, ProfileService profiles,
                           AuditService audit, ApplicationEventPublisher events, AiClient ai) {
        this.referrals = referrals;
        this.users = users;
        this.profiles = profiles;
        this.audit = audit;
        this.events = events;
        this.ai = ai;
    }

    @Transactional
    public ReferralResponse create(Caller student, CreateReferralRequest request) {
        AlumniProfile alumni = referrableAlumnus(request.alumniId());
        if (referrals.existsByStudentIdAndAlumniIdAndStatusIn(student.id(), alumni.getUserId(), OPEN)) {
            throw new ConflictException("You already have an open request to this alumnus");
        }
        ReferralRequest saved;
        try {
            saved = referrals.saveAndFlush(new ReferralRequest(student.id(), alumni.getUserId(),
                    request.company().strip(), request.jobTitle().strip(), blankToNull(request.jobUrl()),
                    request.message().strip()));
        } catch (DataIntegrityViolationException e) {
            // Two clicks at the same moment: the partial unique index uq_referral_open_pair stops the second one.
            throw new ConflictException("You already have an open request to this alumnus");
        }
        audit.record(student.id(), "REFERRAL_REQUESTED", "REFERRAL", saved.getId(), saved.getJobTitle() + " at " + saved.getCompany());
        publish(saved);
        return toResponses(List.of(saved), student).getFirst();
    }

    /** Ask the AI to write a first draft of the message. Nothing is saved, and no transaction is held during the AI call. */
    public DraftResponse draft(Caller student, DraftReferralRequest request) {
        AlumniProfile alumni = referrableAlumnus(request.alumniId());
        UserProfile alumniProfile = profiles.find(alumni.getUserId()).orElseThrow();
        UserProfile me = profiles.find(student.id())
                .orElseThrow(() -> new BadRequestException("Create your profile first, so the draft can mention your skills"));
        AiDtos.DraftResult result = ai.draftReferral(new AiDtos.ReferralDraftRequest(
                new AiDtos.StudentInfo(me.getFullName(), me.getDepartment(), me.getGraduationYear(), me.getHeadline(),
                        List.copyOf(me.getSkills())),
                new AiDtos.AlumniInfo(alumniProfile.getFullName(), alumni.getCompany(), alumni.getJobTitle()),
                new AiDtos.JobInfo(request.company(), request.jobTitle(), request.jobUrl()),
                request.note()));
        return new DraftResponse(result.message(), result.mode());
    }

    @Transactional(readOnly = true)
    public List<ReferralResponse> list(Caller caller, String box, ReferralStatus status) {
        List<ReferralRequest> rows = switch (box) {
            case "sent" -> referrals.findByStudentIdOrderByCreatedAtDesc(caller.id());
            case "received" -> referrals.findByAlumniIdOrderByCreatedAtDesc(caller.id());
            default -> throw new BadRequestException("box must be 'sent' or 'received'");
        };
        if (status != null) {
            rows = rows.stream().filter(r -> r.getStatus() == status).toList();
        }
        return toResponses(rows, caller);
    }

    @Transactional(readOnly = true)
    public ReferralResponse get(Caller caller, Long id) {
        return toResponses(List.of(visible(caller, id)), caller).getFirst();
    }

    @Transactional
    public ReferralResponse act(Caller caller, Long id, ReferralAction action, String note) {
        ReferralRequest referral = visible(caller, id);
        boolean rightPerson = action.actor() == UserRole.ALUMNI
                ? referral.getAlumniId().equals(caller.id())
                : referral.getStudentId().equals(caller.id());
        if (!rightPerson) {
            throw new ConflictException("You cannot " + action.name().toLowerCase() + " this request");
        }
        try {
            referral.moveTo(action.target(), note);
        } catch (IllegalStateException e) {
            throw new ConflictException(e.getMessage());
        }
        audit.record(caller.id(), "REFERRAL_" + action.target(), "REFERRAL", id, null);
        publish(referral);
        return toResponses(List.of(referral), caller).getFirst();
    }

    /** Every hour: requests left unanswered for 14 days become EXPIRED, and the student is told. */
    @Scheduled(cron = "0 0 * * * *")
    @Transactional
    public int expireOldRequests() {
        List<ReferralRequest> stale = referrals.findByStatusAndCreatedAtBefore(ReferralStatus.REQUESTED, Instant.now().minus(EXPIRES_AFTER));
        if (stale.isEmpty()) {
            return 0;
        }
        for (ReferralRequest r : stale) {
            r.moveTo(ReferralStatus.EXPIRED, null);
            publish(r);
        }
        log.info("Expired {} referral requests", stale.size());
        return stale.size();
    }

    // ---------- helpers ----------

    private AlumniProfile referrableAlumnus(Long alumniId) {
        User user = users.findById(alumniId).orElseThrow(() -> new NotFoundException("Alumnus " + alumniId + " not found"));
        if (user.getRole() != UserRole.ALUMNI || user.getStatus() != UserStatus.ACTIVE) {
            throw new NotFoundException("Alumnus " + alumniId + " not found");
        }
        UserProfile profile = profiles.find(alumniId).orElseThrow(() -> new NotFoundException("Alumnus " + alumniId + " not found"));
        if (profile.getAlumni() == null || !profile.getAlumni().isOpenToReferrals()) {
            throw new BadRequestException("This alumnus is not accepting referral requests");
        }
        return profile.getAlumni();
    }

    /** Only the two people involved (or an admin) can see a request; to anyone else it does not exist. */
    private ReferralRequest visible(Caller caller, Long id) {
        return referrals.findById(id)
                .filter(r -> caller.isAdmin() || r.getStudentId().equals(caller.id()) || r.getAlumniId().equals(caller.id()))
                .orElseThrow(() -> new NotFoundException("Referral " + id + " not found"));
    }

    private void publish(ReferralRequest r) {
        Map<Long, UserProfile> people = profiles.findAll(List.of(r.getStudentId(), r.getAlumniId()));
        events.publishEvent(new ReferralEvent(r.getId(), r.getStudentId(), r.getAlumniId(), r.getStatus(),
                nameOf(people.get(r.getStudentId()), "A student"), nameOf(people.get(r.getAlumniId()), "An alumnus"),
                r.getCompany(), r.getJobTitle()));
    }

    private List<ReferralResponse> toResponses(List<ReferralRequest> rows, Caller caller) {
        Set<Long> ids = new HashSet<>();
        rows.forEach(r -> { ids.add(r.getStudentId()); ids.add(r.getAlumniId()); });
        Map<Long, UserProfile> people = profiles.findAll(ids);
        Map<Long, User> accounts = users.findAllById(ids).stream().collect(Collectors.toMap(User::getId, Function.identity()));

        return rows.stream().map(r -> {
            // Emails are private until the alumnus accepts; after that both sides can talk directly.
            boolean shareEmails = r.getStatus() == ReferralStatus.ACCEPTED || r.getStatus() == ReferralStatus.REFERRED;
            UserProfile s = people.get(r.getStudentId());
            UserProfile a = people.get(r.getAlumniId());
            AlumniProfile ad = a == null ? null : a.getAlumni();
            return new ReferralResponse(r.getId(),
                    new StudentSide(r.getStudentId(), nameOf(s, "Student"), shareEmails ? accounts.get(r.getStudentId()).getEmail() : null),
                    new AlumniSide(r.getAlumniId(), nameOf(a, "Alumnus"), ad == null ? null : ad.getCompany(),
                            ad == null ? null : ad.getJobTitle(), shareEmails ? accounts.get(r.getAlumniId()).getEmail() : null),
                    r.getCompany(), r.getJobTitle(), r.getJobUrl(), r.getMessage(), r.getResponseNote(), r.getStatus(),
                    allowedActions(r, caller), r.getCreatedAt(), r.getUpdatedAt());
        }).toList();
    }

    /** Buttons the UI should show: actions this caller may take from the current status. */
    static List<ReferralAction> allowedActions(ReferralRequest r, Caller caller) {
        return Arrays.stream(ReferralAction.values())
                .filter(a -> r.getStatus().canMoveTo(a.target()))
                .filter(a -> a.actor() == UserRole.ALUMNI ? r.getAlumniId().equals(caller.id()) : r.getStudentId().equals(caller.id()))
                .toList();
    }

    private static String nameOf(UserProfile p, String fallback) {
        return p == null ? fallback : p.getFullName();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
