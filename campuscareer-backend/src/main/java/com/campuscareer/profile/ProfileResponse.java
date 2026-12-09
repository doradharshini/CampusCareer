package com.campuscareer.profile;

import com.campuscareer.user.User;
import com.campuscareer.user.UserRole;

import java.time.Instant;
import java.util.List;

public record ProfileResponse(Long userId, String email, UserRole role, String fullName, String headline, String bio,
                              String department, Integer graduationYear, String linkedinUrl, List<String> skills,
                              AlumniDetails alumni, Instant updatedAt) {

    /** showEmail is decided by the service: only for yourself or an admin. */
    static ProfileResponse from(UserProfile p, User user, boolean showEmail) {
        return new ProfileResponse(p.getUserId(), showEmail ? user.getEmail() : null, user.getRole(),
                p.getFullName(), p.getHeadline(), p.getBio(), p.getDepartment(), p.getGraduationYear(),
                p.getLinkedinUrl(), sortedSkills(p), AlumniDetails.from(p.getAlumni()), p.getUpdatedAt());
    }

    static List<String> sortedSkills(UserProfile p) {
        return p.getSkills().stream().sorted(String.CASE_INSENSITIVE_ORDER).toList();
    }
}
