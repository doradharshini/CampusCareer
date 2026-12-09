package com.campuscareer.mentor;

import com.campuscareer.profile.UserProfile;
import org.springframework.stereotype.Component;

/**
 * How similar are the two profiles in MEANING? Uses embeddings: "backend developer" and "server-side engineer"
 * score high even with no shared word. Cosine can be -1..1, so negatives are clamped to 0.
 */
@Component
public class ProfileSimilarityScorer implements MatchScorer {

    @Override public String name() { return "similarity"; }

    @Override public double weight() { return 0.35; }

    @Override
    public double score(UserProfile student, UserProfile alumnus, MatchContext context) {
        return Math.clamp(context.similarity(alumnus.getUserId()), 0.0, 1.0);
    }
}
