package com.campuscareer.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

/** The alumni-only part of a profile (alumni_profiles). Same id as the user. */
@Entity
@Table(name = "alumni_profiles")
public class AlumniProfile {

    @Id
    @Column(name = "user_id")
    private Long userId;

    /**
     * @MapsId = "my primary key IS the profile's primary key". This side owns the foreign key, so Hibernate
     * knows to insert user_profiles first and alumni_profiles second.
     */
    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private UserProfile profile;

    @Column(length = 120)
    private String company;

    @Column(name = "job_title", length = 120)
    private String jobTitle;

    @Column(length = 120)
    private String location;

    @Column(name = "years_experience")
    private Integer yearsExperience;

    @Column(name = "open_to_mentoring", nullable = false)
    private boolean openToMentoring = true;

    @Column(name = "open_to_referrals", nullable = false)
    private boolean openToReferrals = true;

    protected AlumniProfile() {
    }

    AlumniProfile(UserProfile profile) {
        this.profile = profile;
    }

    void update(AlumniDetails details) {
        this.company = ProfileText.clean(details.company(), 120);
        this.jobTitle = ProfileText.clean(details.jobTitle(), 120);
        this.location = ProfileText.clean(details.location(), 120);
        this.yearsExperience = details.yearsExperience();
        this.openToMentoring = details.openToMentoring() == null || details.openToMentoring();
        this.openToReferrals = details.openToReferrals() == null || details.openToReferrals();
    }

    public Long getUserId() { return userId; }
    public String getCompany() { return company; }
    public String getJobTitle() { return jobTitle; }
    public String getLocation() { return location; }
    public Integer getYearsExperience() { return yearsExperience; }
    public boolean isOpenToMentoring() { return openToMentoring; }
    public boolean isOpenToReferrals() { return openToReferrals; }
}
