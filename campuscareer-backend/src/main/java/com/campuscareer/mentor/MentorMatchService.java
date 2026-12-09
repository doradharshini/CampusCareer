package com.campuscareer.mentor;

import com.campuscareer.ai.AiClient;
import com.campuscareer.ai.VectorMath;
import com.campuscareer.common.AiUnavailableException;
import com.campuscareer.common.BadRequestException;
import com.campuscareer.common.Caller;
import com.campuscareer.profile.AlumniProfile;
import com.campuscareer.profile.DirectoryEntry;
import com.campuscareer.profile.ProfileService;
import com.campuscareer.profile.UserProfile;
import com.campuscareer.profile.UserProfileRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Ranks alumni for a student. Total score = sum of (scorer weight x scorer score), weights add up to 1.
 * If the AI service is down, the similarity part is 0 and the other two rules still work (graceful degradation).
 */
@Service
public class MentorMatchService {

    private static final int MAX_CANDIDATES = 300;

    private final List<MatchScorer> scorers; // Spring injects every MatchScorer bean it finds
    private final ProfileService profiles;
    private final UserProfileRepository profileRepository;
    private final AiClient ai;

    public MentorMatchService(List<MatchScorer> scorers, ProfileService profiles,
                              UserProfileRepository profileRepository, AiClient ai) {
        this.scorers = scorers;
        this.profiles = profiles;
        this.profileRepository = profileRepository;
        this.ai = ai;
    }

    /** Not @Transactional: profiles load eagerly, and we do not hold a DB connection during the AI call. */
    public List<MentorMatch> matches(Caller student, int limit) {
        UserProfile me = profiles.find(student.id())
                .orElseThrow(() -> new BadRequestException("Create your profile (with skills) to get mentor matches"));
        List<UserProfile> candidates = profileRepository.findMentorCandidates(PageRequest.of(0, MAX_CANDIDATES));
        if (candidates.isEmpty()) {
            return List.of();
        }
        MatchContext context = similarities(me, candidates);

        List<MentorMatch> results = new ArrayList<>();
        for (UserProfile alumnus : candidates) {
            Map<String, Double> breakdown = new LinkedHashMap<>();
            double total = 0;
            for (MatchScorer scorer : scorers) {
                double s = scorer.score(me, alumnus, context);
                breakdown.put(scorer.name(), round(s));
                total += scorer.weight() * s;
            }
            List<String> shared = sharedSkills(me, alumnus);
            results.add(new MentorMatch(DirectoryEntry.from(alumnus), round(total), breakdown, shared,
                    reasons(alumnus, shared, breakdown, context)));
        }
        return results.stream()
                .sorted(Comparator.comparingDouble(MentorMatch::score).reversed())
                .limit(Math.clamp(limit, 1, 50))
                .toList();
    }

    /** Embed the student and every candidate in ONE call, then compare each candidate with the student. */
    private MatchContext similarities(UserProfile me, List<UserProfile> candidates) {
        List<String> texts = new ArrayList<>();
        texts.add(profileText(me));
        candidates.forEach(c -> texts.add(profileText(c)));
        try {
            List<float[]> vectors = ai.embed(texts);
            Map<Long, Double> byId = new HashMap<>();
            for (int i = 0; i < candidates.size(); i++) {
                byId.put(candidates.get(i).getUserId(), VectorMath.cosine(vectors.getFirst(), vectors.get(i + 1)));
            }
            return new MatchContext(byId, true);
        } catch (AiUnavailableException e) {
            return new MatchContext(Map.of(), false);
        }
    }

    /** The words that describe a person, joined into one text for the embedding model. */
    static String profileText(UserProfile p) {
        StringBuilder sb = new StringBuilder();
        append(sb, p.getHeadline());
        append(sb, p.getBio());
        append(sb, p.getDepartment());
        AlumniProfile a = p.getAlumni();
        if (a != null) {
            append(sb, a.getJobTitle());
        }
        append(sb, "Skills: " + String.join(", ", p.getSkills()));
        return sb.toString();
    }

    private static void append(StringBuilder sb, String value) {
        if (value != null && !value.isBlank()) {
            sb.append(value).append(". ");
        }
    }

    private static List<String> sharedSkills(UserProfile me, UserProfile alumnus) {
        Set<String> theirs = SkillOverlapScorer.lower(alumnus.getSkills());
        return me.getSkills().stream().filter(s -> theirs.contains(s.toLowerCase())).sorted().toList();
    }

    /** Plain-language reasons, so the student understands the ranking (explainability). */
    private static List<String> reasons(UserProfile alumnus, List<String> shared,
                                        Map<String, Double> breakdown, MatchContext context) {
        List<String> reasons = new ArrayList<>();
        if (!shared.isEmpty()) {
            reasons.add("Shares " + shared.size() + " of your skills: " + String.join(", ", shared.stream().limit(5).toList()));
        }
        if (breakdown.getOrDefault("department", 0.0) > 0) {
            reasons.add("Studied in your department (" + alumnus.getDepartment() + ")");
        }
        if (context.aiAvailable() && breakdown.getOrDefault("similarity", 0.0) >= 0.5) {
            reasons.add("Profile is close to yours in meaning (AI similarity)");
        }
        AlumniProfile a = alumnus.getAlumni();
        if (a != null && a.getJobTitle() != null && a.getCompany() != null) {
            reasons.add("Works as " + a.getJobTitle() + " at " + a.getCompany());
        }
        if (!context.aiAvailable()) {
            reasons.add("AI similarity unavailable right now; ranked by skills and department only");
        }
        return reasons;
    }

    private static double round(double v) {
        return Math.round(v * 1000) / 1000.0;
    }
}
