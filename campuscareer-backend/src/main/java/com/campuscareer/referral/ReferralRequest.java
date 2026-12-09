package com.campuscareer.referral;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "referral_requests")
public class ReferralRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "alumni_id", nullable = false)
    private Long alumniId;

    @Column(columnDefinition = "text")
    private String message;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReferralStatus status;

    @Column(length = 120)
    private String company;

    @Column(name = "job_title", length = 120)
    private String jobTitle;

    @Column(name = "job_url", length = 500)
    private String jobUrl;

    @Column(name = "response_note", length = 1000)
    private String responseNote;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ReferralRequest() {
    }

    public ReferralRequest(Long studentId, Long alumniId, String company, String jobTitle, String jobUrl, String message) {
        this.studentId = studentId;
        this.alumniId = alumniId;
        this.company = company;
        this.jobTitle = jobTitle;
        this.jobUrl = jobUrl;
        this.message = message;
        this.status = ReferralStatus.REQUESTED;
    }

    /** The only way to change status. The state machine decides; a wrong move throws. */
    void moveTo(ReferralStatus target, String note) {
        if (!status.canMoveTo(target)) {
            throw new IllegalStateException("Cannot move a " + status + " request to " + target);
        }
        this.status = target;
        if (note != null && !note.isBlank()) {
            this.responseNote = note.strip();
        }
    }

    public Long getId() { return id; }
    public Long getStudentId() { return studentId; }
    public Long getAlumniId() { return alumniId; }
    public String getMessage() { return message; }
    public ReferralStatus getStatus() { return status; }
    public String getCompany() { return company; }
    public String getJobTitle() { return jobTitle; }
    public String getJobUrl() { return jobUrl; }
    public String getResponseNote() { return responseNote; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
