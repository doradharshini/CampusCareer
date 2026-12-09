package com.campuscareer.profile;

import java.util.List;

/** The public card of an alumnus in the directory. No email: contact goes through referral requests. */
public record DirectoryEntry(Long userId, String fullName, String headline, String department, Integer graduationYear,
                             String company, String jobTitle, String location, List<String> skills,
                             boolean openToMentoring, boolean openToReferrals) {

    public static DirectoryEntry from(UserProfile p) {
        AlumniProfile a = p.getAlumni();
        return new DirectoryEntry(p.getUserId(), p.getFullName(), p.getHeadline(), p.getDepartment(), p.getGraduationYear(),
                a == null ? null : a.getCompany(),
                a == null ? null : a.getJobTitle(),
                a == null ? null : a.getLocation(),
                ProfileResponse.sortedSkills(p),
                a != null && a.isOpenToMentoring(),
                a != null && a.isOpenToReferrals());
    }
}
