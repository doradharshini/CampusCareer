package com.campuscareer.mentor;

import com.campuscareer.profile.UserProfile;

/**
 * One way of judging how well an alumnus fits a student, giving a number from 0 to 1.
 * Strategy pattern: each rule is its own small class; the matcher adds them up using their weights.
 * A new rule (for example "same city") is a new class, with no change to the matcher.
 */
public interface MatchScorer {

    String name();

    double weight();

    double score(UserProfile student, UserProfile alumnus, MatchContext context);
}
