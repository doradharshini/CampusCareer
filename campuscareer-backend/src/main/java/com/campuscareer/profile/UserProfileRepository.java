package com.campuscareer.profile;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface UserProfileRepository extends JpaRepository<UserProfile, Long> {

    /**
     * Alumni directory search. Every filter is optional: "(:x is null or ...)" switches a filter off when empty.
     * Text filters arrive already lower-cased and wrapped in % (for example "%spring%").
     * "join User u on u.id = p.userId" is an entity join: the two classes have no Java link, only the same id.
     */
    @Query(value = """
            select p from UserProfile p
              join User u on u.id = p.userId
              left join p.alumni a
            where u.role = com.campuscareer.user.UserRole.ALUMNI
              and u.status <> com.campuscareer.user.UserStatus.DISABLED
              and (:q is null or lower(p.fullName) like :q or lower(coalesce(p.headline, '')) like :q
                   or lower(coalesce(a.company, '')) like :q or lower(coalesce(a.jobTitle, '')) like :q)
              and (:company is null or lower(coalesce(a.company, '')) like :company)
              and (:year is null or p.graduationYear = :year)
              and (:skill is null or exists (
                    select 1 from UserProfile p2 join p2.skills s where p2.userId = p.userId and lower(s) = :skill))
            """,
            countQuery = """
            select count(p) from UserProfile p
              join User u on u.id = p.userId
              left join p.alumni a
            where u.role = com.campuscareer.user.UserRole.ALUMNI
              and u.status <> com.campuscareer.user.UserStatus.DISABLED
              and (:q is null or lower(p.fullName) like :q or lower(coalesce(p.headline, '')) like :q
                   or lower(coalesce(a.company, '')) like :q or lower(coalesce(a.jobTitle, '')) like :q)
              and (:company is null or lower(coalesce(a.company, '')) like :company)
              and (:year is null or p.graduationYear = :year)
              and (:skill is null or exists (
                    select 1 from UserProfile p2 join p2.skills s where p2.userId = p.userId and lower(s) = :skill))
            """)
    Page<UserProfile> searchAlumni(String q, String skill, String company, Integer year, Pageable pageable);

    /** Candidates for mentor matching: active alumni who said yes to mentoring. */
    @Query("""
            select p from UserProfile p
              join User u on u.id = p.userId
              join p.alumni a
            where u.role = com.campuscareer.user.UserRole.ALUMNI
              and u.status = com.campuscareer.user.UserStatus.ACTIVE
              and a.openToMentoring = true
            """)
    List<UserProfile> findMentorCandidates(Pageable pageable);
}
