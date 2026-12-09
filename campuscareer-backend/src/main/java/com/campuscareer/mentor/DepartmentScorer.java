package com.campuscareer.mentor;

import com.campuscareer.profile.UserProfile;
import org.springframework.stereotype.Component;

/** Same department = 1, otherwise 0. A small bonus: shared classes, professors and campus context. */
@Component
public class DepartmentScorer implements MatchScorer {

    @Override public String name() { return "department"; }

    @Override public double weight() { return 0.15; }

    @Override
    public double score(UserProfile student, UserProfile alumnus, MatchContext context) {
        if (student.getDepartment() == null || alumnus.getDepartment() == null) {
            return 0;
        }
        return student.getDepartment().equalsIgnoreCase(alumnus.getDepartment()) ? 1 : 0;
    }
}
