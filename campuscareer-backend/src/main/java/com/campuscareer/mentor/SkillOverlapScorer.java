package com.campuscareer.mentor;

import com.campuscareer.profile.UserProfile;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** What share of the student's skills does the alumnus also have? 3 of my 4 skills = 0.75. */
@Component
public class SkillOverlapScorer implements MatchScorer {

    @Override public String name() { return "skills"; }

    @Override public double weight() { return 0.5; }

    @Override
    public double score(UserProfile student, UserProfile alumnus, MatchContext context) {
        Set<String> mine = lower(student.getSkills());
        if (mine.isEmpty()) {
            return 0;
        }
        Set<String> theirs = lower(alumnus.getSkills());
        long shared = mine.stream().filter(theirs::contains).count();
        return (double) shared / mine.size();
    }

    static Set<String> lower(Set<String> skills) {
        return skills.stream().map(s -> s.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
    }
}
