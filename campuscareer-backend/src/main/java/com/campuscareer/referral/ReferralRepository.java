package com.campuscareer.referral;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface ReferralRepository extends JpaRepository<ReferralRequest, Long> {

    List<ReferralRequest> findByStudentIdOrderByCreatedAtDesc(Long studentId);

    List<ReferralRequest> findByAlumniIdOrderByCreatedAtDesc(Long alumniId);

    boolean existsByStudentIdAndAlumniIdAndStatusIn(Long studentId, Long alumniId, Collection<ReferralStatus> statuses);

    long countByStatus(ReferralStatus status);

    List<ReferralRequest> findByStatusAndCreatedAtBefore(ReferralStatus status, Instant cutoff);
}
