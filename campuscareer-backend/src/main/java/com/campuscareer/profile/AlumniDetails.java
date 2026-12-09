package com.campuscareer.profile;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** Alumni-only fields, used both in requests and responses. */
public record AlumniDetails(
        @Size(max = 120) String company,
        @Size(max = 120) String jobTitle,
        @Size(max = 120) String location,
        @Min(0) @Max(60) Integer yearsExperience,
        Boolean openToMentoring,
        Boolean openToReferrals) {

    static AlumniDetails from(AlumniProfile a) {
        if (a == null) {
            return null;
        }
        return new AlumniDetails(a.getCompany(), a.getJobTitle(), a.getLocation(), a.getYearsExperience(),
                a.isOpenToMentoring(), a.isOpenToReferrals());
    }
}
