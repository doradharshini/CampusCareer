package com.campuscareer.profile;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * One row of user_profiles, plus its skills (profile_skills) and, for alumni, the alumni_profiles row.
 * The id is the user's id (no sequence): a profile belongs to exactly one user.
 */
@Entity
@Table(name = "user_profiles")
public class UserProfile {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(length = 200)
    private String headline;

    @Column(columnDefinition = "text")
    private String bio;

    @Column(length = 100)
    private String department;

    @Column(name = "graduation_year")
    private Integer graduationYear;

    @Column(name = "linkedin_url", length = 255)
    private String linkedinUrl;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** A set of plain strings stored in a child table. Hibernate inserts/deletes the child rows for us. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "profile_skills", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "skill", length = 60, nullable = false)
    private Set<String> skills = new LinkedHashSet<>();

    /** The other side of AlumniProfile.profile. cascade = saved and deleted together with this profile. */
    @OneToOne(mappedBy = "profile", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private AlumniProfile alumni;

    protected UserProfile() {
    }

    public UserProfile(Long userId, String fullName) {
        this.userId = userId;
        this.fullName = ProfileText.clean(fullName, 120);
    }

    void update(UpdateProfileRequest request, boolean isAlumni) {
        this.fullName = ProfileText.clean(request.fullName(), 120);
        this.headline = ProfileText.clean(request.headline(), 200);
        this.bio = ProfileText.clean(request.bio(), 4000);
        this.department = ProfileText.clean(request.department(), 100);
        this.graduationYear = request.graduationYear();
        this.linkedinUrl = ProfileText.clean(request.linkedinUrl(), 255);
        replaceSkills(request.skills());
        if (isAlumni) {
            updateAlumni(request.alumni() != null ? request.alumni() : new AlumniDetails(null, null, null, null, true, true));
        }
    }

    void updateAlumni(AlumniDetails details) {
        if (alumni == null) {
            alumni = new AlumniProfile(this);
        }
        alumni.update(details);
    }

    void setBasics(String department, Integer graduationYear) {
        this.department = ProfileText.clean(department, 100);
        this.graduationYear = graduationYear;
    }

    /** Fill blanks only: never overwrite what the user typed. */
    void fillBlanks(String fullName, String headline) {
        if (this.fullName == null && fullName != null) this.fullName = ProfileText.clean(fullName, 120);
        if (this.headline == null && headline != null) this.headline = ProfileText.clean(headline, 200);
    }

    void replaceSkills(Collection<String> newSkills) {
        skills.clear();
        skills.addAll(ProfileText.skills(newSkills));
    }

    void addSkills(Collection<String> more) {
        Set<String> merged = new LinkedHashSet<>(skills);
        merged.addAll(more);
        replaceSkills(merged);
    }

    public Long getUserId() { return userId; }
    public String getFullName() { return fullName; }
    public String getHeadline() { return headline; }
    public String getBio() { return bio; }
    public String getDepartment() { return department; }
    public Integer getGraduationYear() { return graduationYear; }
    public String getLinkedinUrl() { return linkedinUrl; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Set<String> getSkills() { return Set.copyOf(skills); }
    public AlumniProfile getAlumni() { return alumni; }
}
